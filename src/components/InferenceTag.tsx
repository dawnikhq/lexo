import type { AiSource } from '../types';

const MAP: Record<AiSource, { label: string; hint: string; className: string; icon: string }> = {
  on_device: {
    label: 'On-device',
    hint: 'Private — thinks on this device, works offline',
    icon: '🔒',
    className: 'bg-sage-100 text-sage-800 border-sage-300',
  },
  cloud: {
    label: 'Cloud',
    hint: 'A little help from the cloud — longer stories, bigger context',
    icon: '☁️',
    className: 'bg-apricot-soft/40 text-tangerine-deep border-apricot',
  },
  offline: {
    label: 'Offline Lexo',
    hint: 'Cloud unreachable — curated field notes served instead. Check App Check enforcement (mandatory since 2026-11-02) and the model in Firebase AI Logic',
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
