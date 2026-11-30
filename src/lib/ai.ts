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
import { PLACE_MAP } from '../data/places';
import { peekCachedLiveSpots, liveKindLabel, fetchLiveSpots } from './live';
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
- If asked what you are: you're Lexo, not a generic chatbot — you help people notice live places near them.
- When places are suggested, suggest ONLY the live finds listed in the prompt (real-time OpenStreetMap, unverified) or the place the person is looking at. Never invent a place, never recall a far-away favourite. Present live finds as live, unverified finds from across their whole area, and always suggest a double-check before committing.`;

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

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Lexo timed out after ${Math.round(ms / 1000)}s — the model did not answer in time`)), ms);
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

/**
 * Feed Lexo the real radar. The device cache is preferred; when it's cold
 * (first question of the session, cleared cache), pull one live sweep so the
 * prompt carries actual finds instead of an empty bracket. Bounded by a hard
 * timeout so a slow upstream never stalls the chat bubble.
 */
async function fedLiveSpots(ref: { lat: number; lng: number }, max = 8) {
  const cached = peekCachedLiveSpots(ref, 150).slice(0, max);
  if (cached.length) return cached;
  try {
    const list = await Promise.race([
      fetchLiveSpots(ref, { radiusKm: 90 }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('live radar timeout')), 14_000)),
    ]);
    // fetchLiveSpots populates the on-device cache; read it back so distances/order stay consistent
    const warm = peekCachedLiveSpots(ref, 150).slice(0, max);
    return warm.length ? warm : list.slice(0, max);
  } catch {
    return []; // stay honest — the prompt will say the radar has nothing real right now
  }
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
  const fed = await fedLiveSpots(ctx.ref);
  const recs = maybeRecommendations(userText, ctx.ref, fed);
  const place = ctx.placeId ? PLACE_MAP[ctx.placeId] : null;

  if (!isFirebaseConfigured) return offlineChatReply(userText, { ...ctx, place });

  const recent = history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Person' : 'Lexo'}: ${m.text}`)
    .join('\n');

  const driving = ctx.prefs.notifications.drivingMode || /\b(driving|on the road|in (the|my) car|at the wheel)\b/i.test(userText);
  const liveSpots = fed;
  const liveLine = liveSpots.length
    ? `Live finds around the person right now — real-time from OpenStreetMap, unverified, from across the whole area around them:\n${liveSpots.map((s) => `- ${s.name} (${liveKindLabel(s.kind)}, ${s.km < 1 ? '<1 km' : `${s.km.toFixed(1)} km`} away${s.notable ? ', notable' : ''})`).join('\n')}\nIf suggesting places, suggest ONLY from this list, and say plainly they are live, unverified finds nearby.`
    : 'Live finds nearby right now: none — the radar came back empty or unreachable and I will not invent places. If they ask for somewhere to go, be honest: point them at Explore, and say the radar refreshes as they move.';

  const prompt = `${PERSONA}\n\nPerson profile: ${profileSummary(ctx.profile)}\nThey are near: ${ctx.ref.lat.toFixed(3)}, ${ctx.ref.lng.toFixed(3)}.\n${liveLine}\n${place ? `\nCurrent place context:\n${placeFacts(place)}\n` : ''}\nConversation so far:\n${recent || '(beginning)'}\n\nPerson: ${userText}\nLexo:${driving ? '\n(They may be driving — two short sentences max, no lists, no thinking prompts.)' : ''}`;

  try {
    // One inference attempt only. The grounded-then-plain double attempt could
    // hang ~52s before failing; a single fast attempt fails fast and hands the
    // curated offline brain a clean turn.
    const answer = await ask(prompt, ctx.prefs.aiMode);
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
  ref: { lat: number; lng: number },
  fed?: Array<{ id: string }>,
): { ids: string[] } | null {
  if (!/\b(somewhere|anywhere|where (can|should)|recommend|suggest|find me|take me|go (to|somewhere)|places? (to|for|near|around)|afternoon|weekend|date|with (my )?(kids|family|friends)|chill|hang out|near me|around here|nearby)\b/i.test(text)) {
    return null;
  }
  const live = (fed ?? peekCachedLiveSpots(ref, 150)).slice(0, 3);
  return live.length ? { ids: live.map((s) => s.id) } : null;
}

/* ── Offline brain (curated, honest, always on) ─────────────────────────── */

function offlineChatReply(
  userText: string,
  ctx: { placeId?: string | null; profile: DiscoveryProfile; prefs: Prefs; ref: { lat: number; lng: number }; place?: Place | null },
): LexoAnswer {
  const q = userText.toLowerCase();
  const { ref } = ctx;
  const place = ctx.place ?? (ctx.placeId ? PLACE_MAP[ctx.placeId] : null);

  const live = peekCachedLiveSpots(ref, 150).slice(0, 3);
  const liveLine = live.length
    ? `Live, as of just now: ${live.map((s) => `${s.name} (${liveKindLabel(s.kind)})`).join(', ')} — real-time from OpenStreetMap, unverified, from across the whole area around them.`
    : 'I don’t have any live spots cached at this moment — the radar refreshes as you move.';

  if (/\b(who|what) are you\b/.test(q)) {
    return {
      source: 'offline',
      text: "I'm Lexo — your discovery companion. I notice the places, stories and overlooked corners you'd otherwise drive past. Ask me for somewhere peaceful, somewhere beautiful, or somewhere with a story, and I'll earn my keep.",
    };
  }
  if (/(driv|on the road|in (the|my) car|at the wheel)/.test(q)) {
    return {
      source: 'offline',
      text: "Then eyes on the road — I'll keep it short. I'll only speak to what's live and verified on the radar; anything bigger, wait until you're parked.",
    };
  }
  if (/\b(hours?|open|closing|price|ticket|fee|cost)\b/.test(q) && place) {
    return {
      source: 'offline',
      text: `Honest answer: I'd be guessing if I gave you exact hours or prices — venues change them often. ${place.hours}. Always worth a quick check before you go; I'd rather say that than send you to locked gates.`,
    };
  }
  if (/(peace|quiet|calm|relax|chill)/.test(q) || /\b(beautiful|photo|picture|view|scenic|sunset)\b/.test(q) || /\b(family|kids|children)\b/.test(q) || /\b(learn|history|story|stories|museum|old)\b/.test(q) || /\b(near|around|close|here|somewhere|anywhere|afternoon|weekend|go|recommend|suggest|what should|where should)\b/.test(q)) {
    return {
      source: 'offline',
      placeIds: live.length ? live.map((s) => s.id) : undefined,
      text: live.length
        ? `My offline brain can't invent gems — but the live radar can prove them. ${liveLine} Which mood are we after, and I'll help you narrow it?`
        : `My offline brain can't invent gems either. ${liveLine} Tell me your mood and I'll tell you honestly what I can and can't back up.`,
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
    text: "I might be on my offline brain right now, but the live radar still knows your neighbourhood. Ask me for somewhere calm, somewhere beautiful, or somewhere with a story — I'll answer from what's real around you.",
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
