import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { formatDistance } from '../lib/geo';
import type { Place } from '../types';

interface Props {
  place: Place;
  km: number;
  variant?: 'rail' | 'tile' | 'hero';
  onOpen?: () => void;
}

function SaveButton({ id }: { id: string }) {
  const { isSaved, toggleSave } = useApp();
  const saved = isSaved(id);
  return (
    <button
      onClick={(e) => { e.stopPropagation(); toggleSave(id); }}
      aria-label={saved ? 'Remove from saved places' : 'Save this place'}
      aria-pressed={saved}
      className="tap grid h-9 w-9 place-items-center rounded-full border border-white/40 bg-black/35 text-honey backdrop-blur-md transition-colors hover:bg-black/50"
    >
      <svg width="17" height="17" viewBox="0 0 24 24" fill={saved ? '#F2A65A' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z" />
      </svg>
    </button>
  );
}

function DistanceChip({ km }: { km: number }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-white/40 bg-black/35 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-honey backdrop-blur-md">
      {formatDistance(km)} away
    </span>
  );
}

export default function PlaceCard({ place, km, variant = 'rail' }: Props) {
  const { openOverlay } = useApp();
  const [imgOk, setImgOk] = useState(true);
  const open = () => openOverlay({ kind: 'place', id: place.id });

  const img = (className: string) =>
    imgOk ? (
      <img
        src={place.image}
        alt={place.imageAlt}
        loading="lazy"
        onError={() => setImgOk(false)}
        className={`h-full w-full object-cover ${className}`}
      />
    ) : (
      <div className="flex h-full w-full items-center justify-center bg-sage-800 text-4xl">🌿</div>
    );

  if (variant === 'rail') {
    return (
      <article
        role="button"
        tabIndex={0}
        onClick={open}
        onKeyDown={(e) => e.key === 'Enter' && open()}
        className="tap group relative h-52 w-44 shrink-0 cursor-pointer overflow-hidden rounded-3xl card-shadow"
      >
        {img('transition-transform duration-500 group-hover:scale-105')}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/5" />
        <div className="absolute right-2 top-2"><SaveButton id={place.id} /></div>
        <div className="absolute inset-x-0 bottom-0 p-3">
          <DistanceChip km={km} />
          <h3 className="mt-1.5 font-display text-[15px] font-bold leading-tight text-honey line-clamp-2">{place.name}</h3>
          <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-apricot-soft/90">{place.area}</p>
        </div>
      </article>
    );
  }

  if (variant === 'tile') {
    return (
      <article
        role="button"
        tabIndex={0}
        onClick={open}
        onKeyDown={(e) => e.key === 'Enter' && open()}
        className="tap group relative cursor-pointer overflow-hidden rounded-3xl bg-cream card-shadow"
      >
        <div className="relative h-32 w-full overflow-hidden">
          {img('transition-transform duration-500 group-hover:scale-105')}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute right-2 top-2"><SaveButton id={place.id} /></div>
        </div>
        <div className="p-3">
          <h3 className="font-display text-[14px] font-bold leading-snug text-sage-900 line-clamp-2 min-h-[2.5rem]">{place.name}</h3>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">{formatDistance(km)}</span>
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-tangerine-deep">{place.categories[0]}</span>
          </div>
        </div>
      </article>
    );
  }

  // hero
  return (
    <article
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => e.key === 'Enter' && open()}
      className="tap group relative h-64 w-full cursor-pointer overflow-hidden rounded-[2rem] card-shadow-lg"
    >
      {img('transition-transform duration-700 group-hover:scale-105')}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
      <div className="absolute right-3 top-3"><SaveButton id={place.id} /></div>
      <div className="absolute inset-x-0 bottom-0 p-4">
        <DistanceChip km={km} />
        <h3 className="mt-2 font-display text-[21px] font-bold leading-tight text-honey">{place.name}</h3>
        <p className="mt-0.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-apricot-soft">{place.area}</p>
      </div>
    </article>
  );
}
