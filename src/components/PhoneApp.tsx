import { useState, type JSX } from 'react';
import Mascot from './Mascot';

/**
 * Live, tappable recreation of the Aspen-Figma mobile frames, for the website.
 * Not a screenshot — real React rendering the same anatomy: status bar,
 * lowercase wordmark, azure pin row, Manrope headlines, white discovery
 * cards, the ink Map orb bottom bar. Tabs switch; a few in-screen buttons
 * jump contextually (discovery → story → map).
 */

type MiniTab = 'home' | 'explore' | 'map' | 'saved' | 'profile' | 'story' | 'ask';

const NAV: { id: MiniTab; label: string; icon: JSX.Element }[] = [
  { id: 'home', label: 'Home', icon: <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M4 11.5 12 4l8 7.5" /><path d="M6.5 10v9.5h11V10" /></svg> },
  { id: 'explore', label: 'Explore', icon: <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg> },
  { id: 'map', label: 'Map', icon: <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M9 4 3.5 6.5v13L9 16.5l6 2.5 5.5-2v-13L15 7 9 4z" /><path d="M9 4v12.5M15 7v12" /></svg> },
  { id: 'saved', label: 'Saved', icon: <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M6.5 4h11a.8.8 0 0 1 .8.8V21l-6.3-4.1L5.7 21V4.8a.8.8 0 0 1 .8-.8z" /></svg> },
  { id: 'profile', label: 'World', icon: <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="8.2" r="3.6" /><path d="M5 20c1.4-3.6 4-5.3 7-5.3s5.6 1.7 7 5.3" /></svg> },
];

function StatusBar() {
  return (
    <div className="flex h-6 shrink-0 items-center justify-between px-4 pt-1">
      <span className="text-[8.5px] font-semibold text-ink">9:41</span>
      <div className="flex items-center gap-1 text-ink">
        <svg width="11" height="8" viewBox="0 0 12 9" fill="currentColor" aria-hidden><rect x="0" y="5" width="2.4" height="4" rx="0.6" /><rect x="3.2" y="3.4" width="2.4" height="5.6" rx="0.6" /><rect x="6.4" y="1.8" width="2.4" height="7.2" rx="0.6" /><rect x="9.6" y="0" width="2.4" height="9" rx="0.6" /></svg>
        <svg width="12" height="9" viewBox="0 0 16 12" fill="currentColor" aria-hidden><path d="M8 9.6a1.6 1.6 0 0 1 1.6 1.6H6.4A1.6 1.6 0 0 1 8 9.6zM8 5.6c1.8 0 3.4.7 4.7 1.8l-1.4 1.5A4.6 4.6 0 0 0 8 7.8a4.6 4.6 0 0 0-3.3 1.1L3.3 7.4A6.6 6.6 0 0 1 8 5.6zM8 1.5c3 0 5.8 1.2 7.8 3.2l-1.4 1.4A8.6 8.6 0 0 0 8 3.7a8.6 8.6 0 0 0-6.4 2.4L.2 4.7A10.6 10.6 0 0 1 8 1.5z"/></svg>
        <svg width="15" height="8" viewBox="0 0 22 11" fill="none" aria-hidden><rect x="0.5" y="0.5" width="17" height="10" rx="2.5" stroke="currentColor" /><rect x="2.4" y="2.4" width="11" height="6.2" rx="1.2" fill="currentColor" /><path d="M20.5 4v3a1.8 1.8 0 0 0 0-3z" fill="currentColor" /></svg>
      </div>
    </div>
  );
}

const Pin = ({ size = 10 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
    <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" fill="var(--color-azure)" fillOpacity="0.2" stroke="var(--color-azure)" strokeWidth="2" strokeLinejoin="round" />
    <circle cx="12" cy="10" r="2.3" fill="var(--color-azure)" />
  </svg>
);

const Bell = ({ size = 12 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></svg>
);

function Screen({ tab, go }: { tab: MiniTab; go: (t: MiniTab) => void }) {
  if (tab === 'home') {
    return (
      <div className="flex h-full flex-col px-3 pb-2 pt-1">
        <div className="flex items-center justify-between">
          <span className="font-display text-[15px] font-extrabold lowercase leading-none tracking-[-0.03em] text-ink">lexo</span>
          <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-figma-sage text-ink"><Bell size={13} /></span>
        </div>
        <p className="mt-1.5 flex items-center gap-1 text-[6.5px] font-medium text-ink-soft"><Pin size={8} />Banff National Park, Canada</p>
        <p className="mt-1.5 text-[7.5px] font-medium text-ink-soft">Good morning, Maya.</p>
        <p className="font-display text-[13px] font-extrabold leading-[1.15] tracking-[-0.02em] text-ink">A little outside.<br />A little unexpected.</p>
        <button onClick={() => go('story')} className="mt-1.5 overflow-hidden rounded-2xl bg-cream text-left shadow-[0_6px_18px_-8px_rgba(35,61,50,0.45)]" aria-label="Open Moraine Lake">
          <div className="relative h-[92px]">
            <img src="/places/global/banff-moraine-lake.jpg" alt="Moraine Lake, Banff National Park" className="h-full w-full object-cover" />
            <span className="absolute right-1.5 top-1.5 grid h-4 w-4 place-items-center rounded-full bg-black/45 text-[6px] text-white">→</span>
          </div>
          <div className="p-1.5">
            <p className="text-[5px] font-semibold uppercase tracking-[0.18em] text-ink-soft">Featured for your love of nature</p>
            <p className="font-display text-[9px] font-extrabold leading-tight text-ink">A little green escape.</p>
          </div>
        </button>
        <p className="mt-1.5 text-[8.5px] font-extrabold tracking-[-0.01em] text-ink">Around your world</p>
        <div className="mt-1 flex gap-1.5">
          {[['Machu Picchu', '/places/global/machu-picchu.jpg'], ['Petra', '/places/global/petra.jpg']].map(([n, img]) => (
            <button key={n} onClick={() => go('story')} className="relative h-[42px] flex-1 overflow-hidden rounded-xl" aria-label={`Open ${n}`}>
              <img src={img} alt={n} className="absolute inset-0 h-full w-full object-cover" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
              <span className="absolute bottom-1 left-1.5 right-1.5 truncate text-left text-[6px] font-bold text-honey">{n}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }
  if (tab === 'explore') {
    return (
      <div className="flex h-full flex-col px-3 pb-2 pt-1">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-1 text-[6.5px] font-medium text-ink-soft"><Pin size={8} />Exploring your world</p>
          <button onClick={() => go('ask')} className="text-[6.5px] font-semibold text-ink underline underline-offset-2">Ask Lexo</button>
        </div>
        <p className="mt-1 font-display text-[15px] font-extrabold leading-[1.12] tracking-[-0.02em] text-ink">Where shall<br />we wander?</p>
        <div className="mt-1.5 flex items-center gap-1.5 rounded-full bg-cream px-2 py-1.5 shadow-sm">
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className="text-ink/50"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg>
          <span className="text-[6px] text-ink/40">I’m looking for something…</span>
        </div>
        <p className="mt-1.5 text-[5px] font-semibold uppercase tracking-[0.2em] text-ink-soft">Go by feeling</p>
        <div className="mt-1 grid grid-cols-2 gap-1">
          {['A little peace', 'Something beautiful', 'A little wonder', 'Something different'].map((f, i) => (
            <div key={f} className={`rounded-xl px-1.5 py-1.5 text-[6.5px] font-semibold ${i === 0 ? 'bg-[#EDF0E4] text-ink' : 'bg-cream text-ink shadow-sm'}`}>
              <span className="mb-0.5 block text-[8px]">{['🍃', '✦', '✧', '🗝'][i]}</span>{f}
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-1">{['Jazzy', 'Scenic', 'Lively', 'More'].map((c) => <span key={c} className="rounded-full border border-ink/15 px-1.5 py-0.5 text-[5.5px] font-medium text-ink-soft">{c}</span>)}</div>
        <button onClick={() => go('story')} className="relative mt-1.5 h-[64px] overflow-hidden rounded-2xl text-left" aria-label="Take the long way to the ocean">
          <img src="/places/global/geirangerfjord.jpg" alt="Geirangerfjord, Norway" className="absolute inset-0 h-full w-full object-cover" />
          <span className="absolute inset-0 bg-gradient-to-r from-black/65 to-transparent" />
          <span className="absolute bottom-1.5 left-1.5"><span className="block text-[5px] font-semibold uppercase tracking-[0.16em] text-apricot-soft">Geirangerfjord, Norway</span><span className="block font-display text-[8.5px] font-extrabold text-honey">Take the long way to the fjord.</span></span>
        </button>
      </div>
    );
  }
  if (tab === 'story') {
    return (
      <div className="relative flex h-full flex-col">
        <img src="/places/global/machu-picchu.jpg" alt="Machu Picchu stone terraces in the Andes" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/5 to-black/70" />
        <div className="relative flex items-center justify-between p-2.5">
          <button onClick={() => go('home')} aria-label="Back" className="grid h-6 w-6 place-items-center rounded-full bg-black/45 text-white backdrop-blur"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m14.5 6-6 6 6 6" /></svg></button>
          <span className="grid h-6 w-6 place-items-center rounded-full bg-black/45 text-white backdrop-blur"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M6.5 4h11a.8.8 0 0 1 .8.8V21l-6.3-4.1L5.7 21V4.8a.8.8 0 0 1 .8-.8z" /></svg></span>
        </div>
        <div className="relative mt-auto p-2.5">
          <p className="text-[5px] font-semibold uppercase tracking-[0.2em] text-apricot-soft">History · from the world guide</p>
          <p className="font-display text-[16px] font-extrabold leading-none text-honey">Machu Picchu</p>
          <p className="text-[6.5px] font-medium text-honey/80">Inca citadel · Urubamba Valley</p>
          <div className="mt-1.5 rounded-xl bg-cream/95 p-1.5 backdrop-blur">
            <p className="text-[6px] font-extrabold text-ink">✦ Oh, I think you’ll like this one.</p>
            <p className="mt-0.5 text-[5.5px] leading-snug text-ink-soft">A 15th-century Inca estate rediscovered in 1911 — stone terraces above a cloud forest.</p>
            <div className="mt-1 flex gap-1"><span className="rounded-full bg-figma-sage px-1.5 py-0.5 text-[5px] font-semibold text-ink">✓ Verified history</span><span className="rounded-full bg-figma-sage px-1.5 py-0.5 text-[5px] font-semibold text-ink">Free entry</span></div>
          </div>
          <button onClick={() => go('map')} className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-full bg-ink py-1.5 font-display text-[8px] font-extrabold text-honey">Let’s go<span aria-hidden>→</span></button>
        </div>
      </div>
    );
  }
  if (tab === 'ask') {
    return (
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center gap-1.5 border-b border-[#E2E6DB] px-2.5 py-1.5">
          <button onClick={() => go('home')} aria-label="Back" className="text-ink"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m14.5 6-6 6 6 6" /></svg></button>
          <span className="grid h-[22px] w-[22px] place-items-center rounded-[11px] bg-[#FBE9D9]"><Mascot mood="happy" size={17} /></span>
          <span className="leading-tight"><span className="block text-[7.5px] font-semibold text-ink">Lexo</span><span className="block text-[5px] text-ink-soft">Your curious companion</span></span>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 px-2.5 py-2">
          <p className="max-w-[80%] self-end rounded-2xl rounded-br-md bg-ink px-2 py-1.5 text-[6.5px] font-medium leading-snug text-honey">Somewhere peaceful this afternoon.</p>
          <p className="flex items-center gap-1 text-[5px] font-semibold uppercase tracking-[0.18em] text-ink-soft"><span className="text-tangerine">✦</span> Oh, I think I have just the thing</p>
          <button onClick={() => go('story')} className="w-[78%] overflow-hidden rounded-xl border border-ink/10 bg-cream text-left shadow-sm" aria-label="Open Moraine Lake">
            <img src="/places/global/banff-moraine-lake.jpg" alt="Moraine Lake" className="h-[52px] w-full object-cover" />
            <span className="block p-1.5"><span className="block text-[6px] font-extrabold text-ink">A little green escape.</span><span className="text-[5px] font-medium text-ink-soft">20 min away · ✓ Verified</span></span>
          </button>
          <div className="mt-auto flex gap-1"><span className="rounded-full border border-ink/15 bg-cream px-1.5 py-0.5 text-[5.5px] font-medium text-ink">Show me calmer trails</span><span className="rounded-full border border-ink/15 bg-cream px-1.5 py-0.5 text-[5.5px] font-medium text-ink">Tell me more</span></div>
        </div>
        <div className="shrink-0 border-t border-[#E2E6DB] p-1.5">
          <div className="flex items-center gap-1 rounded-full border border-ink/12 bg-cream px-2 py-1.5 text-[6px] text-ink/40">Ask Lexo something…<svg width="9" height="9" viewBox="0 0 24 24" fill="var(--color-ink)" className="ml-auto"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z" /><path d="M6 11a6 6 0 0 0 12 0h-2a4 4 0 0 1-8 0z" /></svg></div>
          <p className="mt-0.5 text-center text-[4.5px] text-ink-soft">Thoughtful ideas. Always your choice.</p>
        </div>
      </div>
    );
  }
  if (tab === 'map') {
    return (
      <div className="relative flex h-full flex-col">
        <div className="p-2.5">
          <div className="flex items-center gap-1.5 rounded-full bg-cream px-2 py-1.5 shadow-sm">
            <Pin size={9} /><span className="text-[6.5px] font-semibold text-ink">Around your anchor</span>
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="ml-auto text-ink/50"><path d="M4 8h16M7 12h10M10 16h4" /></svg>
          </div>
          <div className="mt-1 flex gap-1"><span className="rounded-full bg-ink px-2 py-0.5 text-[5.5px] font-semibold text-honey">For you</span><span className="rounded-full bg-cream px-2 py-0.5 text-[5.5px] font-medium text-ink-soft">Saved</span><span className="rounded-full bg-cream px-2 py-0.5 text-[5.5px] font-medium text-ink-soft">Recent</span></div>
        </div>
        {/* Stylised map — ink roads on sage parchment, dotted route */}
        <svg viewBox="0 0 200 150" className="mx-2 flex-1 rounded-2xl" style={{ background: '#EDF0E4' }} aria-hidden>
          <path d="M-10 60 Q60 40 110 55 T210 70" stroke="#FFFFFF" strokeWidth="10" fill="none" />
          <path d="M30 -10 Q50 60 45 160" stroke="#FFFFFF" strokeWidth="8" fill="none" />
          <path d="M120 -10 Q105 70 130 160" stroke="#FFFFFF" strokeWidth="7" fill="none" />
          <path d="M-10 110 Q90 95 210 120" stroke="#FFFFFF" strokeWidth="7" fill="none" />
          <path d="M60 30 Q75 35 78 52 Q60 60 48 45 Q48 30 60 30z" fill="#DCE5CF" />
          <path d="M25 125 Q55 118 62 132 Q45 143 25 136z" fill="#DCE5CF" />
          <path d="M30 135 C55 120 60 95 78 75 S120 40 150 28" stroke="#233D32" strokeWidth="2.2" strokeDasharray="1 5" strokeLinecap="round" fill="none" />
          <circle cx="30" cy="135" r="7" fill="#233D32" /><text x="30" y="138" textAnchor="middle" fontSize="8" fill="#F9F9F2" fontWeight="800">1</text>
          <circle cx="78" cy="75" r="7" fill="#233D32" /><text x="78" y="78" textAnchor="middle" fontSize="8" fill="#F9F9F2" fontWeight="800">2</text>
          <circle cx="150" cy="28" r="7" fill="#233D32" /><text x="150" y="31" textAnchor="middle" fontSize="8" fill="#F9F9F2" fontWeight="800">3</text>
        </svg>
        <div className="m-2 mt-1.5 rounded-2xl bg-cream p-2 shadow-md">
          <p className="font-display text-[8.5px] font-extrabold text-ink">Machu Picchu</p>
          <p className="text-[5px] font-medium text-ink-soft">2,430 m above the Urubamba · ✓ Verified history</p>
          <button onClick={() => go('story')} className="mt-1 flex w-full items-center justify-center rounded-full bg-ink py-1.5 font-display text-[7px] font-extrabold text-honey">Open in Maps →</button>
        </div>
      </div>
    );
  }
  if (tab === 'saved') {
    return (
      <div className="flex h-full flex-col px-3 pb-2 pt-1.5">
        <div className="flex items-center justify-between">
          <p className="font-display text-[15px] font-extrabold tracking-[-0.02em] text-ink">Saved</p>
          <span className="grid h-[22px] w-[22px] place-items-center rounded-full border border-ink/20 text-[10px] text-ink">+</span>
        </div>
        <p className="mt-1 font-display text-[12px] font-extrabold leading-tight text-ink">For another day.</p>
        <p className="text-[6px] font-medium text-ink-soft">Good discoveries are worth keeping.</p>
        <p className="mt-1.5 text-[5px] font-semibold uppercase tracking-[0.2em] text-ink-soft">Your collections</p>
        <div className="mt-1 flex gap-1.5">
          {[['Quiet escapes', '/places/global/geirangerfjord.jpg'], ['Weekend wandering', '/places/global/cappadocia.jpg']].map(([n, img]) => (
            <div key={n} className="relative h-[52px] flex-1 overflow-hidden rounded-xl"><img src={img} alt={n} className="absolute inset-0 h-full w-full object-cover" /><span className="absolute inset-0 bg-black/35" /><span className="absolute bottom-1 left-1.5 text-[6px] font-bold text-honey">{n}</span></div>
          ))}
        </div>
        <div className="mt-1.5 flex items-center justify-between"><p className="text-[5px] font-semibold uppercase tracking-[0.2em] text-ink-soft">All saved places</p><span className="text-[5px] font-medium text-ink-soft">View all (4)</span></div>
        <div className="mt-1 space-y-1">
          {[['Machu Picchu', 'World guide · ✓ Verified', '/places/global/machu-picchu.jpg'], ['Moraine Lake', 'World guide · ≈ Estimated', '/places/global/banff-moraine-lake.jpg']].map(([n, meta, img]) => (
            <button key={n} onClick={() => go('story')} className="flex w-full items-center gap-1.5 rounded-xl bg-cream p-1 text-left shadow-sm"><img src={img} alt={n} className="h-[30px] w-[44px] rounded-lg object-cover" /><span><span className="block text-[6.5px] font-extrabold leading-tight text-ink">{n}</span><span className="text-[5px] font-medium text-ink-soft">{meta}</span></span></button>
          ))}
        </div>
      </div>
    );
  }
  // profile — “Your world”
  return (
    <div className="flex h-full flex-col px-3 pb-2 pt-1.5">
      <div className="flex items-center justify-between">
        <p className="font-display text-[15px] font-extrabold tracking-[-0.02em] text-ink">Your world</p>
        <Bell size={13} />
      </div>
      <div className="mt-1.5 flex items-center gap-2 rounded-2xl border border-ink/10 bg-cream p-2 shadow-sm">
        <span className="leading-tight"><span className="block text-[10px] font-extrabold text-ink">Maya</span><span className="text-[5.5px] font-medium text-ink-soft">Curious traveller.</span></span>
        <span className="ml-auto"><Mascot mood="curious" size={34} /></span>
      </div>
      <p className="mt-1.5 flex items-center justify-between text-[5px] font-semibold uppercase tracking-[0.2em] text-ink-soft">What draws you in <span className="text-[5px] font-medium normal-case tracking-normal underline underline-offset-2">Edit</span></p>
      <div className="mt-0.5 flex flex-wrap gap-1">{['Nature', 'Photography', 'Quiet places'].map((t) => <span key={t} className="rounded-full bg-figma-sage px-1.5 py-0.5 text-[5.5px] font-semibold text-ink">{t}</span>)}</div>
      <div className="mt-1.5 rounded-xl border border-ink/10 bg-cream px-2 py-1.5 shadow-sm"><p className="text-[5.5px] font-semibold text-ink">A little adventurous —</p><p className="text-[5px] text-ink-soft">somewhere between hidden gems and the easy way.</p></div>
      <p className="mt-1.5 text-[5px] font-semibold uppercase tracking-[0.2em] text-ink-soft">On your terms</p>
      {[['Location access', 'Precise · while using'], ['Notifications', 'On · gentle nudges'], ['Your data & personalisation', 'On-device first']].map(([k, v]) => (
        <div key={k} className="flex items-center justify-between border-b border-ink/8 py-1"><span className="text-[6px] font-semibold text-ink">{k}</span><span className="flex items-center gap-0.5 text-[5px] text-ink-soft">{v}<span className="text-[6px]">›</span></span></div>
      ))}
    </div>
  );
}

export default function PhoneApp() {
  const [tab, setTab] = useState<MiniTab>('home');
  const nav = tab === 'story' || tab === 'ask' ? null : tab; // highlight nav on nav-tabs only

  return (
    <div role="group" aria-label="Interactive preview of the Lexo app — tap the tabs" className="w-[250px] select-none sm:w-[280px]">
      <div className="overflow-hidden rounded-[34px] border-[6px] border-ink/90 bg-paper shadow-[0_44px_80px_-28px_rgba(35,61,50,0.6)]">
        <StatusBar />
        <div key={tab} className="anim-fade-in h-[400px] sm:h-[430px]">
          <Screen tab={tab} go={setTab} />
        </div>
        {/* Bottom bar — raised ink Map orb, tangerine active dot */}
        <div className="flex h-[52px] shrink-0 items-stretch justify-around border-t border-ink/8 bg-paper px-1 pb-1 pt-1">
          {NAV.map((t) => {
            const active = nav === t.id;
            const isMap = t.id === 'map';
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                aria-label={t.label}
                aria-pressed={active}
                className={`flex w-12 flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${isMap ? '' : ''}`}
              >
                <span className={isMap
                  ? `grid h-8 w-8 place-items-center rounded-full transition-all ${active ? '-translate-y-2 scale-110 bg-ink text-honey shadow-[0_8px_16px_-6px_rgba(35,61,50,0.7)]' : '-translate-y-2 bg-ink/90 text-honey/90'}`
                  : `transition-colors ${active ? 'text-ink' : 'text-ink/35'}`}>
                  {t.icon}
                </span>
                <span className={`text-[5px] font-bold uppercase tracking-[0.14em] ${active ? 'text-ink' : 'text-ink/35'}`}>{t.label}</span>
                <span aria-hidden className={`h-0.5 w-0.5 rounded-full ${active ? 'bg-tangerine' : 'bg-transparent'}`} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
