import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../state/AppContext';
import { PLACE_MAP } from '../data/places';
import { haversineKm, formatDistance } from '../lib/geo';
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
  const { chatOpen, closeChat, chatPlaceId, chatSeed, setChatSeed, prefs, profile, refPoint, isSaved, toggleSave, openOverlay, voiceOn, setVoiceOn, toast } = app;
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
        <div className="flex shrink-0 items-center gap-3 border-b border-ink/10 bg-cream px-4 pb-3 pt-2">
          <div className="mx-auto absolute left-0 right-0 top-1.5 h-1 w-10 rounded-full bg-ink/15" />
          <Mascot mood="happy" size={46} className="mt-1 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[16px] font-bold leading-tight text-sage-900">Lexo</p>
            <div className="mt-0.5 flex items-center gap-1.5">
              {place ? (
                <>
                  <span className="max-w-[140px] truncate rounded-full border border-tangerine/50 bg-apricot-soft/40 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-tangerine-deep">📍 {place.name}</span>
                  <button onClick={() => openOverlay({ kind: 'place', id: place.id })} className="text-[9px] font-extrabold uppercase tracking-wider text-sage-800 underline underline-offset-2">Open</button>
                </>
              ) : (
                <span className="text-[10px] font-bold text-ink-soft">Ask me anything about where you are{isFirebaseConfigured ? '' : ' · demo brain'}</span>
              )}
              {lastSource && <InferenceTag source={lastSource} />}
            </div>
          </div>
          <button
            onClick={() => setVoiceOn(!voiceOn)}
            aria-pressed={voiceOn}
            aria-label={voiceOn ? 'Mute Lexo’s voice' : 'Let Lexo speak his answers'}
            title={voiceOn ? 'Voice on — tap to mute' : 'Voice off — tap to hear Lexo'}
            className={`tap grid h-9 w-9 place-items-center rounded-full border ${voiceOn ? 'border-tangerine bg-apricot-soft/50 text-tangerine-deep' : 'border-ink/10 text-ink-soft'}`}
          >
            {voiceOn
              ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6.5 9H3v6h3.5L11 19V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /></svg>
              : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6.5 9H3v6h3.5L11 19V5z" /><path d="m22 9-6 6M16 9l6 6" /></svg>}
          </button>
          <button onClick={clearChat} aria-label="Clear conversation" className="tap grid h-9 w-9 place-items-center rounded-full border border-ink/10 text-ink-soft hover:text-tangerine-deep">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1.2 13a2 2 0 0 0 2 1.8h5.6a2 2 0 0 0 2-1.8L18 7M9 7V4.8A.8.8 0 0 1 9.8 4h4.4a.8.8 0 0 1 .8.8V7" /></svg>
          </button>
          <button onClick={closeChat} aria-label="Close" className="tap grid h-9 w-9 place-items-center rounded-full border border-ink/10 text-ink-soft">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </div>

        {driving && (
          <div className="shrink-0 border-b border-tangerine/30 bg-tangerine/10 px-4 py-1.5 text-center text-[10px] font-extrabold uppercase tracking-[0.16em] text-tangerine-deep">🚗 Driving mode — short answers only</div>
        )}

        {/* Messages */}
        <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto no-scrollbar px-4 py-4">
          {messages.length === 0 && (
            <div className="flex flex-col items-center gap-3 pt-4 text-center">
              <p className="font-display text-[20px] font-bold leading-snug text-sage-900">Hey, what are we<br />curious about today?</p>
              <p className="max-w-[30ch] text-[11.5px] font-semibold text-ink-soft">You can ask me about places nearby, find somewhere to visit, or tell me what kind of experience you’re looking for.</p>
              <div className="mt-1 flex flex-wrap justify-center gap-2">
                {place && (
                  <button onClick={() => void send(`Tell me something interesting about ${place.name}`)} className="tap rounded-full border border-tangerine/60 bg-apricot-soft/40 px-3.5 py-2 text-[11px] font-bold text-tangerine-deep">Tell me about {place.name}</button>
                )}
                {GENERAL_PROMPTS.map((p) => (
                  <button key={p} onClick={() => void send(p)} className="tap rounded-full border border-sage-300 bg-sage-50 px-3.5 py-2 text-[11px] font-bold text-sage-800">{p}</button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) =>
            m.role === 'user' ? (
              <div key={m.id} className="ml-auto max-w-[80%] rounded-3xl rounded-br-md bg-sage-800 px-4 py-2.5 text-[13px] font-semibold leading-snug text-honey">{m.text}</div>
            ) : (
              <div key={m.id} className="max-w-[92%]">
                <div className="rounded-3xl rounded-bl-md border border-ink/10 bg-cream px-4 py-3 text-[13px] font-medium leading-relaxed text-ink card-shadow">{m.text}</div>
                <div className="mt-1 flex items-center gap-2 pl-1">
                  {m.source && <InferenceTag source={m.source} />}
                </div>
                {m.placeIds && m.placeIds.length > 0 && (
                  <div className="mt-1.5 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                    {m.placeIds.map((id) => {
                      const p = PLACE_MAP[id];
                      if (!p) return null;
                      const km = haversineKm(refPoint, p);
                      return (
                        <div key={id} className="w-40 shrink-0 overflow-hidden rounded-2xl border border-ink/10 bg-cream card-shadow">
                          <div
                            role="button"
                            tabIndex={0}
                            className="block w-full text-left"
                            onClick={() => openOverlay({ kind: 'place', id: p.id })}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openOverlay({ kind: 'place', id: p.id }); } }}
                          >
                            <div className="relative h-20 w-full">
                              <img src={p.image} alt={p.imageAlt} loading="lazy" className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
                              <button
                                onClick={(e) => { e.stopPropagation(); toggleSave(p.id); }}
                                aria-pressed={isSaved(p.id)}
                                aria-label={isSaved(p.id) ? 'Unsave' : 'Save'}
                                className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-black/45 text-honey backdrop-blur"
                              >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill={isSaved(p.id) ? '#F2A65A' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M6.5 4h11a.8.8 0 0 1 .8.8V21l-6.3-4.1L5.7 21V4.8a.8.8 0 0 1 .8-.8z" /></svg>
                              </button>
                            </div>
                            <div className="p-2">
                              <p className="text-[10px] font-extrabold leading-tight text-sage-900 line-clamp-2">{p.name}</p>
                              <p className="mt-0.5 text-[8.5px] font-bold uppercase tracking-[0.14em] text-ink-soft">{formatDistance(km)} · {p.area}</p>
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
          className="flex shrink-0 items-center gap-2 border-t border-ink/10 bg-cream px-4 pb-[max(0.8rem,env(safe-area-inset-bottom))] pt-2.5"
          onSubmit={(e) => { e.preventDefault(); void send(input); }}
        >
          {voiceCaps.stt && (
            <button
              type="button"
              onClick={startVoice}
              disabled={busy}
              aria-label={listening ? 'Listening…' : 'Talk to Lexo'}
              aria-pressed={listening}
              className={`tap grid h-12 w-12 shrink-0 place-items-center rounded-2xl border-2 disabled:opacity-40 ${listening ? 'border-tangerine bg-apricot-soft/60 text-tangerine-deep' : 'border-ink/10 bg-paper text-sage-800'}`}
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
            placeholder={listening ? 'Listening…' : driving ? 'Eyes on the road…' : 'Ask Lexo something…'}
            aria-label="Message Lexo"
            className="w-full rounded-2xl border-2 border-ink/10 bg-paper px-4 py-3 text-[14px] font-semibold text-sage-900 placeholder:text-ink/35 focus:border-sage-600"
          />
          <button type="submit" disabled={busy || !input.trim()} aria-label="Send" className="tap grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-tangerine text-sage-950 disabled:opacity-40">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12 20 4l-5 8 5 8-16-8z" /><path d="M15 20 11 12 20 4" /></svg>
          </button>
        </form>
      </div>
    </div>
  );
}
