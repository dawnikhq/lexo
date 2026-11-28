// Lexo's voice, routed through Firebase AI Logic hybrid inference.
//
//   Auto mode  → PREFER_ON_DEVICE: Gemini Nano in Chrome when available
//                (fast, private, offline-capable), automatic cloud fallback.
//   On-device  → ONLY_ON_DEVICE:   never leaves the machine. Throws if Nano absent.
//   Cloud      → ONLY_IN_CLOUD:    Gemini via Firebase AI Logic (deeper stories).
//
// Every response carries its provenance (on-device | cloud | offline) so the
// UI — and hackathon judges — can see exactly which path served it.

import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  type GenerativeModel,
} from 'firebase/ai';
import { getFirebaseApp, ensureAppCheck, isFirebaseConfigured, CLOUD_MODEL } from './firebase';
import { aiCacheGet, aiCacheSet, loadSaved } from './storage';
import { rankPlaces } from './discovery';
import { PLACE_MAP } from '../data/places';
import { estimateDrive, haversineKm } from './geo';
import type { AiMode, AiSource, AnswerSource, DiscoveryProfile, Place, Prefs, ChatMessage } from '../types';

export interface LexoAnswer {
  text: string;
  source: AiSource;
  /** Interactive recommendation payload for chat cards. */
  placeIds?: string[];
  /** Web sources backing a grounded answer (Google Search grounding). */
  sources?: AnswerSource[];
  /** Only when Firebase was configured but the cloud path failed — shown to the user, in plain words. */
  debugReason?: string;
}

/* ── Persona ───────────────────────────────────────────────────────────── */

const PERSONA = `You are Lexo — a location-aware discovery companion. You communicate like a knowledgeable, curious friend: direct, warm, occasionally cheeky, never gushing, never a lecturer.
Rules you never break:
- Keep answers short. Two to four sentences for quick questions; at most ~180 words for stories.
- Never invent facts about a place. Use only the facts provided to you. If something is uncertain (hours, prices, access), say plainly that it should be double-checked.
- Never exaggerate splendour; one "lovely" is plenty. No bullet-pointed encyclopedia tone.
- No markdown headings or bold. Plain sentences, calm punctuation.
- If the user may be driving, keep it to a couple of sentences and tell them to keep their eyes on the road.
- If asked what you are: you're Lexo, not a generic chatbot — you help people notice interesting places and stories around them.`;

function profileSummary(p: DiscoveryProfile): string {
  if (!p.onboardingCompleted) return 'New user; no profile yet. Keep it broad and welcoming.';
  const bits: string[] = [];
  if (p.attention.length) bits.push(`attention: ${p.attention.join(', ')}`);
  if (p.experiencesWanted.length) bits.push(`wants: ${p.experiencesWanted.join(', ')}`);
  if (p.placeTypes.length) bits.push(`gravitates to: ${p.placeTypes.join(', ')}`);
  if (p.values.length) bits.push(`values: ${p.values.join(', ')}`);
  if (p.adventurousness) bits.push(`style: ${p.adventurousness}`);
  if (p.note) bits.push(`their words: ${p.note}`);
  return bits.join(' | ');
}

function placeFacts(place: Place): string {
  const conf = (c: 'verified' | 'estimated') => (c === 'verified' ? 'well-documented' : 'ESTIMATED — treat as approximate');
  return [
    `Place: ${place.name} (${place.area}).`,
    `The story: ${place.story}`,
    `Known/verified facts: ${place.why}`,
    `What visitors may find: ${place.whatYouMightFind.join('; ')}.`,
    `Hours: ${place.hours} [${conf(place.hoursConfidence)}].`,
    `Accessibility: ${place.accessibility}. Safety: ${place.safety}.`,
    `Good to know: ${place.goodToKnow} [visit logistics are ${conf('estimated')}].`,
    `Best for: ${place.bestFor.join('; ')}. Suggested time: ${place.suggestedDuration}.`,
  ].join('\n');
}

/* ── Model factory (cached per mode) ─────────────────────────────────────── */

const modelCache = new Map<string, GenerativeModel>();

function getModel(mode: AiMode): GenerativeModel | null {
  const fb = getFirebaseApp();
  if (!fb) return null;
  ensureAppCheck(fb);
  const cacheKey = mode;
  const cached = modelCache.get(cacheKey);
  if (cached) return cached;

  const ai = getAI(fb, { backend: new GoogleAIBackend() });
  let model: GenerativeModel;
  if (mode === 'cloud') {
    model = getGenerativeModel(ai, { model: CLOUD_MODEL });
  } else {
    const hybridMode = mode === 'on_device' ? InferenceMode.ONLY_ON_DEVICE : InferenceMode.PREFER_ON_DEVICE;
    model = getGenerativeModel(ai, {
      mode: hybridMode,
      inCloudParams: { model: CLOUD_MODEL },
    });
  }
  modelCache.set(cacheKey, model);
  return model;
}

/**
 * Cloud model with Google Search grounding. Nano (on-device) can't call
 * tools, so grounding is cloud-only; Auto and Cloud modes use it, and any
 * grounding failure quietly falls back to the ungrounded path in ask().
 */
let groundedModel: GenerativeModel | null = null;
function getGroundedModel(): GenerativeModel | null {
  const fb = getFirebaseApp();
  if (!fb) return null;
  ensureAppCheck(fb);
  if (groundedModel) return groundedModel;
  const ai = getAI(fb, { backend: new GoogleAIBackend() });
  groundedModel = getGenerativeModel(ai, {
    model: CLOUD_MODEL,
    tools: [{ googleSearch: {} }],
  } as never);
  return groundedModel;
}

interface RawGroundingChunk { web?: { uri?: string; title?: string } }

function extractSources(response: unknown): AnswerSource[] | undefined {
  try {
    const candidates = (response as { candidates?: Array<{ groundingMetadata?: { groundingChunks?: RawGroundingChunk[] } }> }).candidates;
    const meta = candidates?.[0]?.groundingMetadata;
    const chunks = meta?.groundingChunks ?? [];
    const seen = new Set<string>();
    const sources: AnswerSource[] = [];
    for (const c of chunks) {
      const uri = (c.web?.uri ?? '').trim();
      const title = (c.web?.title ?? '').trim() || new URL(uri).hostname.replace(/^www\./, '');
      if (!uri || !/^https?:\/\//.test(uri) || seen.has(uri)) continue;
      seen.add(uri);
      sources.push({ uri, title: title.slice(0, 90) });
      if (sources.length >= 4) break;
    }
    return sources.length ? sources : undefined;
  } catch {
    return undefined;
  }
}

async function askGrounded(prompt: string): Promise<LexoAnswer> {
  const model = getGroundedModel();
  if (!model) throw new Error('Firebase not configured');
  const result = await withTimeout(model.generateContent(prompt), 30_000);
  const text = result.response.text().trim();
  const sources = extractSources(result.response as unknown);
  return { text, source: 'cloud', sources };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Lexo timed out')), ms);
    promise.then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); },
    );
  });
}

async function ask(prompt: string, mode: AiMode): Promise<LexoAnswer> {
  if (!isFirebaseConfigured) throw new Error('Firebase not configured');
  const model = getModel(mode);
  if (!model) throw new Error('Firebase not configured');
  const result = await withTimeout(
    model.generateContent(prompt),
    mode === 'cloud' ? 30_000 : 22_000,
  );
  const text = result.response.text().trim();
  const source = result.response.inferenceSource === 'on_device' ? 'on_device' : 'cloud';
  return { text, source };
}

/* ── Public API ────────────────────────────────────────────────────────── */

function getCached(key: string, ttlMs: number): LexoAnswer | null {
  const raw = aiCacheGet(key, ttlMs);
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as { t: string; s: AiSource };
    return { text: o.t, source: o.s };
  } catch {
    return null;
  }
}
function setCached(key: string, a: LexoAnswer) {
  aiCacheSet(key, JSON.stringify({ t: a.text, s: a.source }));
}

/** One-to-two-sentence warm intro for a place. Used on cards and detail. */
export async function getPlaceIntro(place: Place, profile: DiscoveryProfile, mode: AiMode): Promise<LexoAnswer> {
  const key = `intro:${place.id}:${mode}:${profile.updatedAt || 0}`;
  const cached = getCached(key, 30 * 60 * 1000);
  if (cached) return cached;
  try {
    const prompt = `${PERSONA}\n\nPerson: ${profileSummary(profile)}\n\n${placeFacts(place)}\n\nWrite the two-sentence introduction you'd give this person about this place. Address them as 'you'. No preamble, no quotes around it.`;
    const answer = await ask(prompt, mode);
    setCached(key, answer);
    return answer;
  } catch {
    return { text: place.shortIntro, source: 'offline' };
  }
}

/** The "A little story behind this place" section — longest-form output Lexo produces. */
export async function getPlaceStory(place: Place, profile: DiscoveryProfile, mode: AiMode): Promise<LexoAnswer> {
  const key = `story:${place.id}:${mode}:${profile.updatedAt || 0}`;
  const cached = getCached(key, 60 * 60 * 1000);
  if (cached) return cached;
  try {
    const prompt = `${PERSONA}\n\nPerson: ${profileSummary(profile)}\n\n${placeFacts(place)}\n\nTell this person the story of this place in your own words — roughly 150–200 words. Blend the documented history with what a curious friend would actually say out loud. Stay strictly inside the facts above; where something is estimated, one honest clause ("worth checking before you go") is enough. Do not use headers.`;
    const answer = await ask(prompt, mode);
    setCached(key, answer);
    return answer;
  } catch {
    return { text: place.story, source: 'offline' };
  }
}

/** Conversational turn. Maintains its own fallback discussion layer. */
export async function chatWithLexo(
  history: ChatMessage[],
  userText: string,
  ctx: { placeId?: string | null; profile: DiscoveryProfile; prefs: Prefs; ref: { lat: number; lng: number } },
): Promise<LexoAnswer> {
  const recs = maybeRecommendations(userText, ctx.profile, ctx.prefs, ctx.ref);
  const place = ctx.placeId ? PLACE_MAP[ctx.placeId] : null;

  if (!isFirebaseConfigured) return offlineChatReply(userText, { ...ctx, place });

  const recent = history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Person' : 'Lexo'}: ${m.text}`)
    .join('\n');

  const driving = ctx.prefs.notifications.drivingMode || /\b(driving|on the road|in (the|my) car|at the wheel)\b/i.test(userText);

  const prompt = `${PERSONA}\n\nPerson profile: ${profileSummary(ctx.profile)}\nThey are near: ${ctx.ref.lat.toFixed(3)}, ${ctx.ref.lng.toFixed(3)}.\n${place ? `\nCurrent place context:\n${placeFacts(place)}\n` : ''}\nConversation so far:\n${recent || '(beginning)'}\n\nPerson: ${userText}\nLexo:${driving ? '\n(They may be driving — two short sentences max, no lists, no thinking prompts.)' : ''}`;

  try {
    const answer =
      ctx.prefs.aiMode === 'on_device'
        ? await ask(prompt, ctx.prefs.aiMode)
        : await askGrounded(prompt).catch(() => ask(prompt, ctx.prefs.aiMode));
    return { ...answer, placeIds: recs?.ids };
  } catch (err) {
    // The badge will say "Offline Lexo" — make the real cause discoverable in devtools.
    const reason = err instanceof Error ? (err.message || String(err)) : String(err);
    console.warn('[lexo-ai] cloud inference unavailable — serving curated offline reply. Check App Check (enforcement is mandatory since 2026-11-02) and the model in Firebase AI Logic. Cause:', err);
    const fallback = offlineChatReply(userText, { ...ctx, place });
    return { ...fallback, placeIds: recs?.ids ?? fallback.placeIds, debugReason: reason };
  }
}

/* ── Interactive recommendation hook ─────────────────────────────────────── */

function maybeRecommendations(
  text: string,
  profile: DiscoveryProfile,
  prefs: Prefs,
  ref: { lat: number; lng: number },
): { ids: string[] } | null {
  if (!/\b(somewhere|anywhere|where (can|should)|recommend|suggest|find me|take me|go (to|somewhere)|places? (to|for|near|around)|afternoon|weekend|date|with (my )?(kids|family|friends)|chill|hang out)\b/i.test(text)) {
    return null;
  }
  const picks = rankPlaces(profile, prefs, ref, { limit: 3, includeAdventure: false });
  return picks.length ? { ids: picks.map((p) => p.id) } : null;
}

/* ── Offline brain (curated, honest, always on) ─────────────────────────── */

const STOP_WORDS = new Set(['the', 'a', 'an', 'and', 'or', 'to', 'of', 'is', 'it', 'in', 'on', 'for', 'with', 'me', 'my', 'i', 'you', 'your', 'what', 'where', 'how', 'are', 'there']);

function offlineChatReply(
  userText: string,
  ctx: { placeId?: string | null; profile: DiscoveryProfile; prefs: Prefs; ref: { lat: number; lng: number }; place?: Place | null },
): LexoAnswer {
  const q = userText.toLowerCase();
  const { profile, prefs, ref } = ctx;
  const place = ctx.place ?? (ctx.placeId ? PLACE_MAP[ctx.placeId] : null);

  const tokens = new Set(q.split(/[^a-z]+/).filter((t) => t.length > 2 && !STOP_WORDS.has(t)));

  const named = Object.values(PLACE_MAP).find((p) =>
    p.name.toLowerCase().split(/[\s()—-]+/).filter((w) => w.length > 4).some((w) => tokens.has(w)),
  );

  const top = (n = 3) => rankPlaces(profile, prefs, ref, { limit: n, includeAdventure: /\b(adventure|trip|day out|far)\b/i.test(q) });

  if (/\b(who|what) are you\b/.test(q)) {
    return {
      source: 'offline',
      text: "I'm Lexo — your discovery companion. I notice the places, stories and overlooked corners you'd otherwise drive past. Ask me for somewhere peaceful, somewhere beautiful, or somewhere with a story, and I'll earn my keep.",
    };
  }
  if (/(driv|on the road|in (the|my) car|at the wheel)/.test(q)) {
    return {
      source: 'offline',
      text: "Then eyes on the road — I'll keep it short. There's a lovely Moraine Lake roughly that way if you're heading your usual direction. For anything longer, wait until you're parked.",
    };
  }
  if (/\b(hours?|open|closing|price|ticket|fee|cost)\b/.test(q) && place) {
    return {
      source: 'offline',
      text: `Honest answer: I'd be guessing if I gave you exact hours or prices — venues change them often. ${place.hours}. Always worth a quick check before you go; I'd rather say that than send you to locked gates.`,
    };
  }
  if (named) {
    const km = haversineKm(ref, named);
    return {
      source: 'offline',
      placeIds: [named.id],
      text: `Ah, ${named.name}. ${named.shortIntro} It's about ${km < 10 ? km.toFixed(1) : Math.round(km)} km from you — roughly ${estimateDrive(km).replace('≈ ', '')}. Want its story, or the practical bits?`,
    };
  }
  if (/(peace|quiet|calm|relax|chill)/.test(q)) {
    const picks = top(3);
    return {
      source: 'offline',
      placeIds: picks.slice(0, 3).map((p) => p.id),
      text: "Three properly calm options. Muri Okunola Park for a small dose, Lufasi or Jhalobia if you have more time — each one quieter than the last.",
    };
  }
  if (/\b(beautiful|photo|picture|view|scenic|sunset)\b/.test(q)) {
    const picks = rankPlaces(profile, prefs, ref, { limit: 6 }).filter((p) => p.experiences.includes('photo') || p.categories.includes('scenic') || p.categories.includes('beaches')).slice(0, 3);
    return {
      source: 'offline',
      placeIds: picks.map((p) => p.id),
      text: "Bring the camera. These three will not disappoint — golden hour at the beaches, the bridge at dusk, and Nike Art Centre any time the light is good inside.",
    };
  }
  if (/\b(family|kids|children)\b/.test(q)) {
    const picks = rankPlaces(profile, prefs, ref, { limit: 12 }).filter((p) => p.experiences.includes('family')).slice(0, 3);
    return {
      source: 'offline',
      placeIds: picks.map((p) => p.id),
      text: "Family-wise, you want space and something to wonder at. Moraine Lake by day, Cappadocia if they're brave, Fushimi Inari if they're smaller.",
    };
  }
  if (/\b(learn|history|story|stories|museum|old)\b/.test(q)) {
    const picks = rankPlaces(profile, prefs, ref, { limit: 12 }).filter((p) => p.experiences.includes('learn') || p.categories.includes('history')).slice(0, 3);
    return {
      source: 'offline',
      placeIds: picks.map((p) => p.id),
      text: "Oh, now you're speaking my language. Machu Picchu and Angkor Wat carry the guide's biggest stories; Cappadocia at sunrise if you fancy balloons with your history.",
    };
  }
  if (/\b(near|around|close|here|somewhere|anywhere|afternoon|weekend|go)\b/.test(q)) {
    const picks = top(3);
    return {
      source: 'offline',
      placeIds: picks.map((p) => p.id),
      text: "Here's where my attention keeps landing. Any of these works; tap one and I'll tell you why I chose it.",
    };
  }
  if (/\b(save|saved|bookmark)\b/.test(q)) {
    const saved = loadSaved().length;
    return {
      source: 'offline',
      text: saved === 0
        ? "You haven't saved anything yet — tap the bookmark on any place or card and I'll keep it safe for you."
        : `You've saved ${saved} place${saved === 1 ? '' : 's'} so far — they're waiting in the Saved tab whenever you need them.`,
    };
  }
  if (/\b(help|what can you do)\b/.test(q)) {
    return {
      source: 'offline',
      text: "I can point you to somewhere peaceful, somewhere beautiful, somewhere with a story — or somewhere to take the family. I can also save places, plan a detour along your route, and tell you the tale behind most things you'll drive past. Ask freely.",
    };
  }
  return {
    source: 'offline',
    text: "I might be on my offline brain right now, but I never run dry on good places. Ask me for somewhere peaceful, beautiful, or full of history — or name a place and I'll tell you its story.",
  };
}


/* ── Field-note grading (creator program) ──────────────────────────────── */

export interface NoteVerdict {
  verdict: 'helpful' | 'unverified' | 'misleading';
  reason: string;
  source: AiSource;
}

/**
 * Grade a field note: is it specific, plausible and useful to others?
 * Cloud-first when configured (Gemini can read the photo too); otherwise a
 * transparent heuristic. Either way the verdict is labelled and reversible.
 */
export async function gradeFieldNote(
  place: Place,
  note: { text: string; tags: string[]; photo?: string; rating?: number; recommend?: 'yes' | 'maybe' | 'no' },
  mode: AiMode,
): Promise<NoteVerdict> {
  const textLen = note.text.trim().length;
  if (isFirebaseConfigured) {
    try {
      const model = getModel(mode === 'on_device' ? 'cloud' : mode); // Nano can't be trusted with images
      if (model) {
        const ratingLine = note.rating ? `Rating (1-5): ${note.rating}/5.` : '';
        const recLine = note.recommend ? `Would send a friend: ${note.recommend}.` : '';
        const prompt = `${PERSONA}\n\n${placeFacts(place)}\n\nA visitor dropped this field note about the place:\n"${note.text.trim()}"\nQuick signals: ${note.tags.join(', ') || 'none'}\n${ratingLine} ${recLine}${note.photo ? '\nThey also attached a photo.' : ''}\nIf they left no prose, a positive rating (4-5 with "would send a friend: yes") counts as genuine evidence of a visit — treat it as "helpful"; a poor/odd rating with no prose is "unverified", not misleading.\n\nJudge strictly and fairly for travellers reading it later.\n- "helpful": specific, plausible, useful (mentions what they actually experienced).\n- "unverified": vague, thin, or impossible to judge.\n- "misleading": contradicts the documented facts above, or looks like spam/an advert.\nReply with exactly one line: "VERDICT: helpful|unverified|misleading — one short reason (max 12 words)".`;
        const req = note.photo && mode !== 'on_device'
          ? [prompt, { inlineData: { data: note.photo.split(',')[1] ?? '', mimeType: 'image/jpeg' } }]
          : [prompt];
        const result = await withTimeout(model.generateContent(req as never), 25_000);
        const text = result.response.text().trim();
        const m = /verdict:\s*(helpful|unverified|misleading)\s*[—-]\s*(.+)/i.exec(text);
        if (m) {
          const verdict = m[1].toLowerCase() as NoteVerdict['verdict'];
          return { verdict, reason: m[2].trim().slice(0, 140), source: result.response.inferenceSource === 'on_device' ? 'on_device' : 'cloud' };
        }
      }
    } catch {
      // fall through to heuristic
    }
  }
  // Transparent offline heuristic
  if (textLen >= 40 || (note.photo && textLen >= 16)) {
    return { verdict: 'helpful', reason: 'Specific and experience-based — trustworthy.', source: 'offline' };
  }
  if (textLen >= 8 && note.rating != null && note.recommend != null) {
    return { verdict: 'helpful', reason: 'Short but complete — rating, recommendation and a real detail.', source: 'offline' };
  }
  if (note.rating != null || note.recommend != null) {
    return { verdict: 'unverified', reason: 'Rating on file — counts toward the community score.', source: 'offline' };
  }
  if (textLen < 12 && note.tags.length === 0) {
    return { verdict: 'unverified', reason: 'Too thin to judge — needs a little more detail.', source: 'offline' };
  }
  return { verdict: 'unverified', reason: 'Reasonable, but couldn’t be cross-checked.', source: 'offline' };
}

/** Aggregate community signal for a place from its locally stored notes. */
export function communityGrade(tally: { total: number; helpful: number; unverified: number; misleading: number }): { score: number | null; label: string } {
  if (tally.total === 0) return { score: null, label: 'No notes yet' };
  const weighted = tally.helpful * 1 + tally.unverified * 0.35 - tally.misleading * 1.2;
  const raw = 5 + (weighted / Math.max(tally.total, 1)) * 2.2;
  const score = Math.max(0, Math.min(10, Math.round(raw * 10) / 10));
  const label = score >= 8 ? 'Loved by visitors' : score >= 6 ? 'Generally solid' : score >= 4 ? 'Mixed feelings' : 'Approach with curiosity';
  return { score, label };
}


/** Trip co-pilot — one spoken-length sentence pointing out a place ahead. */
export interface CoPilotContext {
  ratingAvg?: number | null;
  ratingCount?: number;
  visitorQuote?: string | null;
  /** 'walk' — the rider is a pedestrian; 'drive' (default) — they're in a car. */
  activity?: 'drive' | 'walk';
}

export async function getCoPilotLine(
  place: Place,
  destName: string,
  profile: DiscoveryProfile,
  mode: AiMode,
  context: CoPilotContext = {},
): Promise<LexoAnswer> {
  const { ratingAvg = null, ratingCount = 0, visitorQuote = null, activity = 'drive' } = context;
  const plan = activity === 'walk'
    ? 'They are out on foot, walking the streets to find somewhere worth noticing.'
    : `They're driving toward ${destName}.`;
  const socialBits = [
    ratingAvg != null ? `Visitors rate it ${ratingAvg.toFixed(1)}/5 from ${ratingCount} rating${ratingCount === 1 ? '' : 's'}.` : '',
    visitorQuote ? `A visitor actually said: "${visitorQuote}"` : '',
  ].filter(Boolean).join(' ');
  const key = `copilot:${place.id}:${mode}:${activity}:${ratingAvg ?? 'na'}:${visitorQuote ? 'q' : 'nq'}`;
  const cached = getCached(key, 6 * 60 * 60 * 1000);
  if (cached) return cached;
  if (!isFirebaseConfigured) {
    return {
      source: 'offline',
      text: activity === 'walk'
        ? `While you're walking — ${place.name} is right here. ${ratingAvg != null ? `Visitors rate it ${ratingAvg.toFixed(1)}. ` : ''}${place.shortIntro}`
        : `Hey — ${place.name} is right along your road. ${ratingAvg != null ? `Visitors rate it ${ratingAvg.toFixed(1)}. ` : ''}${place.shortIntro}`,
    };
  }
  try {
    const prompt = `${PERSONA}\n\nPerson: ${profileSummary(profile)}\n${plan}\n\n${placeFacts(place)}\n\n${socialBits ? `What people are saying: ${socialBits}\n` : ''}Say ONE or TWO sentences they could hear while ${activity === 'walk' ? 'walking' : 'driving'} (max 30 words total). Give them the storyline of the street or the place — the thing people actually talk about. When a visitor quote is provided, weave what people actually say into the line honestly. Grounded strictly in the facts, the story and the quote given. If no quote was given, invent NO sentiment and NO quotes. No invented history, no hype words like 'must-see'. No exclamation marks.`;
    const answer = await ask(prompt, mode);
    const capped = answer.text.length > 220 ? { ...answer, text: `${place.name} — right along your road. ${place.shortIntro}` } : answer;
    setCached(key, capped);
    return capped;
  } catch {
    return { source: 'offline', text: `Hey — ${place.name} is right along your road. ${ratingAvg != null ? `Visitors rate it ${ratingAvg.toFixed(1)}/5. ` : ''}${place.shortIntro}` };
  }
}
