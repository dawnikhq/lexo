import type { AiSource } from '../types';

const MAP: Record<AiSource, { label: string; hint: string; className: string; icon: string }> = {
  on_device: {
    label: 'On-device',
    hint: 'Gemini Nano on this browser — private, offline-capable',
    icon: '🔒',
    className: 'bg-sage-100 text-sage-800 border-sage-300',
  },
  cloud: {
    label: 'Cloud',
    hint: 'Gemini via Firebase AI Logic — longer stories, bigger context',
    icon: '☁️',
    className: 'bg-apricot-soft/40 text-tangerine-deep border-apricot',
  },
  offline: {
    label: 'Offline Lexo',
    hint: 'Curated field notes — no network, no keys needed',
    icon: '✎',
    className: 'bg-parchment text-ink-soft border-ink/15',
  },
};

export default function InferenceTag({ source, className = '' }: { source: AiSource; className?: string }) {
  const m = MAP[source];
  return (
    <span
      title={m.hint}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.08em] ${m.className} ${className}`}
    >
      <span aria-hidden className="text-[10px] leading-none">{m.icon}</span>
      {m.label}
    </span>
  );
}
