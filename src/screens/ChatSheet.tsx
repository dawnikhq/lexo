import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../state/AppContext';
import { PLACE_MAP } from '../data/places';
import { haversineKm, formatDistance } from '../lib/geo';
import { peekCachedLiveSpots, liveKindIcon, liveKindLabel } from '../lib/live';
import { chatWithLexo } from '../lib/ai';
import { loadChat, saveChat } from '../lib/storage';
import { isFirebaseConfigured } from '../lib/firebase';
import { listenOnce, voiceCaps, speak, stopSpeaking } from '../lib/voice';
import InferenceTag from '../components/InferenceTag';
import Mascot from '../components/Mascot';
import type { ChatMessage } from '../types';

const GENERAL_PROMPTS = [
  'Where can I go this afternoon?',
  'Find somewhere beautiful nearby.',
  'Somewhere peaceful, please.',
  'What’s worth learning around here?',
];

let idCounter = 0;
const nextId = () => `${Date.now()}-${(idCounter += 1)}`;

export default function ChatSheet() {
  const app = useApp();
  const { chatOpen, closeChat, chatPlaceId, chatSeed, setChatSeed, prefs, profile, refPoint, refLabel, isSaved, toggleSave, openOverlay, voiceOn, setVoiceOn, toast } = app;
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadChat());
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelVoiceRef = useRef<(() => void) | null>(null);

  const place = chatPlaceId ? PLACE_MAP[chatPlaceId] : null;

  // Seed the input from deep links (e.g. “Ask Lexo about this →”)
  useEffect(() => {
    if (chatOpen && chatSeed) {
      setInput(chatSeed);
      setChatSeed(null);
      inputRef.current?.focus();
    }
  }, [chatOpen, chatSeed, setChatSeed]);

  useEffect(() => {
    if (chatOpen) {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [chatOpen, messages.length]);

  const lastSource = useMemo(() => [...messages].reverse().find((m) => m.role === 'lexo')?.source, [messages]);

  // Stop Lexo's voice when the sheet closes or unmounts
  useEffect(() => {
    if (!chatOpen) stopSpeaking();
    return () => stopSpeaking();
  }, [chatOpen]);

  if (!chatOpen) return null;

  const startVoice = () => {
    if (listening || busy) return;
    setListening(true);
    cancelVoiceRef.current = listenOnce({
      onFinal: (transcript) => { setInput(''); void send(transcript); },
      onEnd: () => setListening(false),
      onError: (message) => { setListening(false); toast(message, '🎙️'); },
    });
  };

  const send = async (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    const userMsg: ChatMessage = { id: nextId(), role: 'user', text, ts: Date.now() };
    const next = [...messages, userMsg];
    setMessages(next);
    saveChat(next);
    setInput('');
    setBusy(true);
    try {
      const answer = await chatWithLexo(next, text, { placeId: chatPlaceId, profile, prefs, ref: refPoint });
      const lexoMsg: ChatMessage = {
        id: nextId(),
        role: 'lexo',
        text: answer.text,
        source: answer.source,
        placeIds: answer.placeIds,
        sources: answer.sources,
        debugReason: answer.debugReason,
        ts: Date.now(),
      };
      setMessages((prev) => {
        const out = [...prev, lexoMsg];
        saveChat(out);
        return out;
      });
      if (voiceOn) speak(lexoMsg.text);
    } finally {
      setBusy(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
    saveChat([]);
  };

  const driving = prefs.notifications.drivingMode;

  return (
    <div className="absolute inset-0 z-[52] flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="Conversation with Lexo">
      <button className="absolute inset-0 bg-sage-950/55 backdrop-blur-[2px]" onClick={closeChat} aria-label="Close conversation" />
      <div className="anim-slide-up relative flex h-[86%] flex-col overflow-hidden rounded-t-[2rem] bg-paper md:ml-auto md:h-full md:max-w-[440px] md:rounded-none md:border-l md:border-ink/10">
        {/* Header */}
        {/* Figma “06 · Ask Lexo” header — back chevron, companion tile, divider, context row */}
        <div className="relative shrink-0 bg-paper px-4 pb-0 pt-2">
          <div className="flex items-center gap-3">
            <button onClick={closeChat} aria-label="Back" className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink hover:bg-figma-sage">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m14.5 6-6 6 6 6" /></svg>
            </button>
            <div className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[21px] bg-[#FBE9D9]">
              <Mascot mood="happy" size={34} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[17px] font-semibold leading-[25px] text-ink">Lexo</p>
              <p className="-mt-0.5 text-[10px] font-normal leading-[15px] text-ink-soft">Your curious companion</p>
            </div>
          <button
            onClick={() => setVoiceOn(!voiceOn)}
            aria-pressed={voiceOn}
            aria-label={voiceOn ? 'Mute Lexo’s voice' : 'Let Lexo speak his answers'}
            title={voiceOn ? 'Voice on — tap to mute' : 'Voice off — tap to hear Lexo'}
            className={`tap grid h-9 w-9 place-items-center rounded-full ${voiceOn ? 'bg-apricot-soft/60 text-tangerine-deep' : 'bg-figma-sage text-ink'}`}
          >
            {voiceOn
              ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6.5 9H3v6h3.5L11 19V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /></svg>
              : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6.5 9H3v6h3.5L11 19V5z" /><path d="m22 9-6 6M16 9l6 6" /></svg>}
          </button>
          <button onClick={clearChat} aria-label="Clear conversation" className="tap grid h-9 w-9 place-items-center rounded-full bg-figma-sage text-ink hover:text-tangerine-deep">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1.2 13a2 2 0 0 0 2 1.8h5.6a2 2 0 0 0 2-1.8L18 7M9 7V4.8A.8.8 0 0 1 9.8 4h4.4a.8.8 0 0 1 .8.8V7" /></svg>
          </button>
          </div>
          {/* Context row — sage pill, like frame 06 */}
          <div className="mt-2 border-t border-[#E2E6DB] pt-2">
            <div className="flex items-center gap-2 rounded-2xl bg-figma-sage px-3.5 py-2.5">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--color-ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0"><circle cx="12" cy="12" r="8.5" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>
              {place ? (
                <>
                  <span className="min-w-0 flex-1 truncate text-[11.5px] font-medium text-ink">About {place.name}</span>
                  <button onClick={() => openOverlay({ kind: 'place', id: place.id })} className="shrink-0 text-[10.5px] font-bold text-azure underline underline-offset-2">Open</button>
                </>
              ) : (
                <span className="min-w-0 flex-1 truncate text-[11.5px] font-medium text-ink">Around {refLabel.split(',')[0]} · {new Date().getHours() < 12 ? 'This morning' : new Date().getHours() < 17 ? 'This afternoon' : 'This evening'}</span>
              )}
              {lastSource && <span className="shrink-0"><InferenceTag source={lastSource} /></span>}
            </div>
            {!isFirebaseConfigured && <p className="mt-1 text-center text-[8.5px] font-semibold uppercase tracking-[0.16em] text-ink-soft/60">Demo brain — answers are illustrative</p>}
          </div>
        </div>

        {driving && (
          <div className="shrink-0 border-b border-tangerine/30 bg-tangerine/10 px-4 py-1.5 text-center text-[10px] font-extrabold uppercase tracking-[0.16em] text-tangerine-deep">🚗 Driving mode — short answers only</div>
        )}

        {/* Messages */}
        <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto no-scrollbar px-4 py-4">
          {messages.length === 0 && (
            <div className="flex flex-col items-center gap-2.5 pt-3 text-center">
              <p className="text-[8.5px] font-bold uppercase tracking-[0.28em] text-ink-soft">Today, a little curiosity</p>
              <p className="font-display text-[23px] font-bold leading-[1.18] tracking-[-0.02em] text-ink">Hey, what are we<br />curious about today?</p>
              <p className="max-w-[36ch] text-[11px] font-medium leading-snug text-ink-soft">Places nearby, somewhere to visit, or the kind of experience you’re after — I’m listening.</p>
              <div className="mt-1 flex flex-wrap justify-center gap-2">
                {place && (
                  <button onClick={() => void send(`Tell me something interesting about ${place.name}`)} className="tap rounded-full bg-figma-sage px-4 py-2 text-[11px] font-semibold text-ink">Tell me about {place.name}</button>
                )}
                {GENERAL_PROMPTS.map((p, i) => (
                  <button key={p} onClick={() => void send(p)} className={`tap rounded-full px-4 py-2 text-[11px] font-semibold text-ink ${i % 2 === 0 ? 'bg-figma-sage' : 'bg-apricot-soft'}`}>{p}</button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) =>
            m.role === 'user' ? (
              <div key={m.id} className="ml-auto max-w-[80%] rounded-[24px] rounded-br-[6px] bg-ink px-4 py-2.5 text-[13px] font-medium leading-snug text-honey">{m.text}</div>
            ) : (
              <div key={m.id} className="max-w-[94%]">
                <div className="flex items-start gap-2">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="var(--color-ink)" aria-hidden className="mt-1 shrink-0"><path d="M12 2c.3 3.89 2.93 6.52 6.82 6.82-3.89.3-6.52 2.93-6.82 6.82-.3-3.89-2.93-6.52-6.82-6.82C9.07 8.52 11.7 5.89 12 2z" /></svg>
                  <div className="min-w-0">
                    <p className="whitespace-pre-line text-[13.5px] font-normal leading-relaxed text-ink">{m.text}</p>
                    <div className="mt-1.5 flex items-center gap-2">
                      {m.source && <InferenceTag source={m.source} />}
                    </div>
                    {m.debugReason && (
                      <p className="mt-1 max-w-md text-[9px] font-semibold leading-snug text-tangerine-deep/90">Why offline? {m.debugReason}</p>
                    )}
                    {m.sources && m.sources.length > 0 && (
                      <div className="mt-1 flex max-w-md flex-wrap items-center gap-1">
                        <span className="text-[7.5px] font-extrabold uppercase tracking-[0.18em] text-ink-soft/80">Sources</span>
                        {m.sources.map((src) => (
                          <a key={src.uri} href={src.uri} target="_blank" rel="noreferrer" title={src.uri} className="tap max-w-[11rem] truncate rounded-full border border-ink/10 bg-cream px-2 py-1 text-[9px] font-semibold text-ink-soft hover:text-ink">{src.title} ↗</a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                {m.placeIds && m.placeIds.length > 0 && (
                  <div className="mt-2 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                    {m.placeIds.map((id) => {
                      const p = PLACE_MAP[id];
                      if (!p) {
                        // Live, real-time find from OpenStreetMap — real now, unverified, across the whole area
                        const live = peekCachedLiveSpots(refPoint, 25).find((spot) => spot.id === id);
                        if (!live) return null;
                        return (
                          <div key={id} className="w-60 shrink-0 rounded-3xl border border-[#1A73E8]/25 bg-white/80 card-shadow">
                            <div className="flex items-center gap-2.5 p-3">
                              <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#1A73E8]/10 text-2xl">{liveKindIcon(live.kind)}</span>
                              <div className="min-w-0 flex-1">
                                <p className="line-clamp-2 text-[12px] font-bold leading-snug text-ink">{live.name}</p>
                                <p className="mt-0.5 text-[8px] font-extrabold uppercase tracking-[0.14em] text-[#1A73E8]">Live · {liveKindLabel(live.kind)} · {live.km < 1 ? '<1 km' : `${live.km.toFixed(1)} km`} · unverified</p>
                              </div>
                            </div>
                            <a href={`https://www.google.com/maps/search/?api=1&query=${live.lat},${live.lng}`} target="_blank" rel="noreferrer" className="tap flex items-center justify-between gap-2 border-t border-ink/8 px-3.5 py-2.5 text-left text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#1A73E8]">
                              Drive there — live
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
                            </a>
                          </div>
                        );
                      }
                      const km = haversineKm(refPoint, p);
                      return (
                        <div key={id} className="w-64 shrink-0 overflow-hidden rounded-3xl border border-ink/8 bg-cream card-shadow">
                          <div role="button" tabIndex={0} className="block w-full cursor-pointer text-left" aria-label={`Explore ${p.name}`} onClick={() => openOverlay({ kind: 'place', id: p.id })} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openOverlay({ kind: 'place', id: p.id }); } }}>
                            <div className="relative h-28 w-full">
                              <img src={p.image} alt={p.imageAlt} loading="lazy" className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
                              <button
                                onClick={(e) => { e.stopPropagation(); toggleSave(p.id); }}
                                aria-pressed={isSaved(p.id)}
                                aria-label={isSaved(p.id) ? 'Unsave' : 'Save'}
                                className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/45 text-paper backdrop-blur"
                              >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill={isSaved(p.id) ? '#F9F9F2' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M6.5 4h11a.8.8 0 0 1 .8.8V21l-6.3-4.1L5.7 21V4.8a.8.8 0 0 1 .8-.8z" /></svg>
                              </button>
                            </div>
                            <div className="px-3.5 pt-3">
                              <p className="text-[12.5px] font-bold leading-snug text-ink">{p.name}</p>
                              <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-ink-soft">{p.categories[0]} · {formatDistance(km)}</p>
                            </div>
                            <div className="mt-2 flex items-center justify-between gap-2 border-t border-ink/8 px-3.5 py-2.5">
                              <span className="text-[11px] font-bold text-ink">Explore this place</span>
                              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="text-ink"><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ),
          )}

          {busy && (
            <div className="flex items-center gap-2 pl-1 pt-1" aria-live="polite">
              <span className="typing-dot h-2.5 w-2.5 rounded-full bg-sage-500" />
              <span className="typing-dot h-2.5 w-2.5 rounded-full bg-sage-500" style={{ animationDelay: '0.16s' }} />
              <span className="typing-dot h-2.5 w-2.5 rounded-full bg-sage-500" style={{ animationDelay: '0.32s' }} />
              <span className="ml-1 text-[10px] font-extrabold uppercase tracking-widest text-ink-soft">Lexo is thinking</span>
            </div>
          )}
        </div>

        {/* Composer */}
        <form
          className="shrink-0 border-t border-[#E2E6DB] bg-paper px-4 pb-[max(0.45rem,env(safe-area-inset-bottom))] pt-2.5"
          onSubmit={(e) => { e.preventDefault(); void send(input); }}
        >
          <div className="flex items-center gap-2">
          {voiceCaps.stt && (
            <button
              type="button"
              onClick={startVoice}
              disabled={busy}
              aria-label={listening ? 'Listening…' : 'Talk to Lexo'}
              aria-pressed={listening}
              className={`tap grid h-12 w-12 shrink-0 place-items-center rounded-2xl disabled:opacity-40 ${listening ? 'bg-apricot-soft/70 text-tangerine-deep' : 'bg-figma-sage text-ink'}`}
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0h-2a5 5 0 0 1-10 0z" /><path d="M12 18v3m-3 0h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
              </svg>
            </button>
          )}
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={listening ? 'Listening…' : driving ? 'Eyes on the road…' : 'Ask a little more...'}
            aria-label="Message Lexo"
            className="h-14 w-full rounded-full border border-ink/10 bg-cream px-5 text-[14px] font-medium text-ink placeholder:text-ink/40 focus:border-ink/30 focus:outline-none"
          />
          <button type="submit" disabled={busy || !input.trim()} aria-label="Send" className="tap grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-ink text-paper disabled:opacity-30">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2 11 13" /><path d="M22 2 15 22l-4-9-9-4z" /></svg>
          </button>
          </div>
          {/* Figma caption — "Thoughtful ideas. Always your choice." */}
          <p className="mt-1.5 flex items-center justify-center gap-1.5 text-[10px] font-normal leading-[15px] text-ink-soft">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>
            Thoughtful ideas. Always your choice.
          </p>
        </form>
      </div>
    </div>
  );
}
