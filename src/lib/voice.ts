// Voice — Web Speech API. No keys, no servers: Lexo speaks with the voice
// already on your device, and listens with Chrome's built-in recognition.
// Perfect for the co-pilot: hands-free while driving.

export const voiceCaps = {
  tts: typeof window !== 'undefined' && 'speechSynthesis' in window,
  stt: typeof window !== 'undefined' && (('SpeechRecognition' in window) || ('webkitSpeechRecognition' in window)),
};

let preferredVoice: SpeechSynthesisVoice | null = null;

function pickVoice(): SpeechSynthesisVoice | null {
  if (!voiceCaps.tts) return null;
  if (preferredVoice) return preferredVoice;
  const voices = window.speechSynthesis.getVoices();
  preferredVoice =
    voices.find((v) => v.lang === 'en-NG') ??
    voices.find((v) => /en-GB/.test(v.lang)) ??
    voices.find((v) => /en[-_]/.test(v.lang) && v.localService) ??
    voices.find((v) => /en[-_]/.test(v.lang)) ??
    voices[0] ??
    null;
  return preferredVoice;
}

/** Speak text aloud, interrupting anything in progress. */
export function speak(text: string, opts: { onEnd?: () => void; rate?: number } = {}): void {
  if (!voiceCaps.tts) { opts.onEnd?.(); return; }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickVoice();
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang ?? 'en-NG';
  utterance.rate = opts.rate ?? 1.02;
  utterance.pitch = 1.0;
  utterance.volume = 1;
  if (opts.onEnd) utterance.onend = () => opts.onEnd?.();
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (voiceCaps.tts) window.speechSynthesis.cancel();
}

interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: unknown) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

/** Listen for one utterance. Returns a cancel function. */
export function listenOnce(cb: {
  onFinal: (transcript: string) => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}): () => void {
  if (!voiceCaps.stt) {
    cb.onError?.('Voice input isn’t supported in this browser — Chrome on Android/Desktop works best.');
    cb.onEnd?.();
    return () => {};
  }
  const Ctor = (window as unknown as { SpeechRecognition?: new () => RecognitionLike; webkitSpeechRecognition?: new () => RecognitionLike })
    .SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition: new () => RecognitionLike }).webkitSpeechRecognition;
  const rec = new Ctor();
  rec.lang = 'en-NG';
  rec.interimResults = false;
  rec.continuous = false;
  rec.maxAlternatives = 1;
  rec.onresult = (ev) => {
    const transcript = Array.from(ev.results as ArrayLike<ArrayLike<{ transcript: string }>>)
      .map((r) => r[0]?.transcript ?? '')
      .join(' ')
      .trim();
    if (transcript) cb.onFinal(transcript);
  };
  rec.onerror = (ev) => {
    const code = (ev as { error?: string }).error ?? 'unknown';
    cb.onError?.(code === 'not-allowed' ? 'Microphone access was denied.' : `Couldn't catch that (${code}).`);
  };
  rec.onend = () => cb.onEnd?.();
  try {
    rec.start();
  } catch {
    cb.onError?.('Voice input is busy — try again.');
    cb.onEnd?.();
    return () => {};
  }
  return () => {
    try { rec.abort(); } catch { /* already stopped */ }
  };
}
