# Lexo — A more human way to experience the world

> **Lexo is a global tourist assistant.** It helps you find interesting places anywhere on Earth, tells you the stories behind them, and introduces you to experiences worth having — combining on-device and cloud AI through **Firebase AI Logic hybrid inference**.

Built for the **BuildHybrid AI Hackathon 2026** (“Build AI apps that run on-device and in the cloud with Firebase AI Logic”). Platform: **Web (Chrome)** — Gemini Nano on-device, Gemini in the cloud, one SDK call site.

---

## Why both AI paths? The honest answer

A companion that lives in your pocket shouldn’t need the internet to be delightful, and it shouldn’t be dumb when it is connected. Lexo splits deliberately:

| Moment | Where it runs | Why |
| --- | --- | --- |
| Quick warm intros (“Here’s a lovely lake…”) | **On-device · Gemini Nano** | Instant, private, works offline, zero tokens spent |
| Short chat answers, on-device Q&A | **On-device · Gemini Nano** | Conversational intimacy; nothing leaves the machine |
| Long-form “A little story behind this place” | **Cloud · Gemini via Firebase AI Logic** | Needs reasoning headroom; generated only when asked |
| Everything, if Chrome has no Nano | **Cloud fallback — automatic** | `PREFER_ON_DEVICE` handles it transparently |
| No Firebase config / fully offline | **Offline Lexo — curated field notes** | The app *never* breaks; it degrades with dignity |

Every AI-generated block in the UI carries a small badge — **🔒 On-device**, **☁️ Cloud**, or **✎ Offline Lexo** — so judges (and users) can see exactly which path served the answer. Profile → **How Lexo thinks** lets you force *Auto / On-device / Cloud only* live.

## The product in one minute

Open Lexo → meet it (it has a name, a cap and opinions) → answer nine quick get-to-know-you questions → receive your **discovery profile** → land on a home screen that says *“Something caught my attention…”* and shows a real place near you, chosen because of what you told it. Tap through for the place’s full story, ask the in-app companion anything, save places into collections, or let Lexo suggest a scenic detour on the way somewhere — then hand off to Google Maps for the actual driving.

It is not a maps app, not a review directory, and not a chatbot bolted onto a pin. It is a **companion**: it remembers what you like, it’s honest about what it doesn’t know (verified vs estimated info is a first-class citizen), and it never confuses frequency with care.

## What’s built (V1)

- **Welcome → onboarding → discovery profile** — mascot-led full-screen welcome, “You don’t always need a destination,” “Oh, hello there,” account creation/sign-in (**Google, Apple and email** — Firebase Authentication when configured; Apple requires the Apple provider/Services ID in Firebase; local email-hash demo otherwise), “We’re in!” arrival, “Now this is where things get interesting,” a **global location picker** (device GPS or search/pick any country, city or neighbourhood — OpenStreetMap Nominatim, key-less), nine visual get-to-know-you steps with 1/9→9/9 progress, profile reveal and mascot loading arrival. Full-width, responsive from phone to laptop.
- **Home — “Something caught my attention…”** — personalized hero pick (when you’re near a hand-checked place); anywhere else on Earth, Lexo anchors the map/chat/planning around the chosen place honestly (refreshes, dismissible), interest-driven rails (“Around your world”), “Your next adventure” (Machu Picchu, Cappadocia, Angkor Wat), continue-exploring row, contextual nudge entry point.
- **Responsive everywhere** — bottom-nav phone layout below 768 px; tablet/laptop/desktop get a sidebar workspace, grid layouts, two-pane place detail and a right-docked chat panel. Installable PWA-style shell.
- **Trip mode — full in-app navigation** — start a trip in-app (Journey → *Start trip in Lexo*) and you land straight on a full-screen map with the **Google-style look** (OpenStreetMap tiles with Esri World Street fallback — free, no key, no Google ToS) with a **tilted, heading-following camera** — the way Google *feels* on a trip, built without copying Google's product: blue route with casing (straight-line paints instantly, upgrades to real OSRM road geometry from a primary + mirror host), puck with heading cone, step-by-step maneuvers with a maneuver banner and **spoken directions**, live arrival ETA, minutes-left, km-to-go, progress bar, speed chip, re-centre control. Passing-place callouts pop up **on the road itself, only while a trip is active** — with photo + community grade + stars. Ending a trip clears the feed: the map goes quiet again. Never re-routes silently.
- **The front door — website-feel landing** — every fresh visit opens on a Uber-style public page (sticky nav, “Get started — free”/“Sign in”, destination-widget hero, product tiles, how-it-works, honest-stats band, story band, footer). Signed-out taps on any CTA open a full-screen auth page (split brand/form on desktop) with **email sign-up/sign-in, Google and Apple** — every path into the app. Demo builds (no auth configured) skip the page and go straight in. One tap (“Open Lexo / Get started”) enters the app for the rest of the session; come back in a new tab and you land here again. Signing out returns you here.
- **Kit-styled home header** — big Fraunces “Good morning, {name}” greeting, orange-ringed avatar (→ Profile), notification bell, Uber-style search bar, and a black “Your world so far” stats card (places explored · saved · field notes) with the tangerine “Plan my next outing” CTA that hands the vibe to the in-app companion.
- **Walking mode — on-foot companion** — on the Map tab, tap **Walk** and Lexo turns into a street-level guide: a live “Near you now” sheet (curated spots within 1.5 km, distance-sorted, tap to open) plus callout cards that pop as you pass gems (auto-dismissing, tappable). Voice follows the same law as driving — only high-rated places get the mic; cards show for every curated place. Your position marker moves live while you walk. Best with device location enabled; without it the near-me list falls back to the area anchor and stays static.
- **Voice everywhere** — chat composer mic (speech-to-text) and a speaker toggle so Lexo reads answers aloud; co-pilot speaks hands-free callouts while driving — but **only for places with real community love** (★ ≥ 4, net-helpful visitor notes, or Lexo's curated gems until ratings exist) and always with the road/place storyline and real visitor quotes when available — offline, on-device speech only.
- **Schedule visits** — from any place or co-pilot card: tonight / tomorrow / this weekend / pick a time; stored on-device, shown under Profile → Planned visits, one tap to add to Google Calendar, past-due visits nudge you to leave a field note.
- **Field notes (creator program)** — at any place: photo + quick signals + a few honest words — **or just answer the two one-tap rating questions** ("How was it, honestly?" 1–5 · "Would you send a friend?" absolutely/maybe/not really) and Lexo grades *that* as a rating review. Lexo AI-grades every note (helpful / unverified / misleading) and awards **+10 pts, +15 when marked helpful**. Community grade (x/10 AI-verdict score) and the raw **★ rating average** are computed from aggregated notes and shown on every place, co-pilot card and note. Reward plan lands with the creator program — points tracked now.
- **Firebase, wired for real** — Authentication (email + Google + Apple), Firestore sync (profile, prefs, saved, collections, notes), Storage for note photos, App Check — all env-gated; the app works fully offline without them. See `docs/firebase-setup.md` for the 30-minute setup.
- **Explore** — search, category filters, experience-led intents (“I want somewhere peaceful…”), suggestion chips, genuinely working relevance ranking.
- **Map ↔ Journey, in sync** — Open-data tiles everywhere (OSM with Esri fallback, Google-like where reachable); each pin offers **ROUTE →** which opens the route planner; **Journey shows a live route preview map** (real road geometry via OSRM) with chosen stops marked; during an active trip the Map tab draws your route, destination and a one-tap return to the navigation view. The trip map is a pitched, bearing-following full-screen view (MapLibre, WebGL with graceful fallback).
- **Place detail** — AI intro, *why it’s worth visiting*, *a little story behind this place* (hybrid-inference generated, cached), what you might find, before-you-go (hours marked ✓ verified / ≈ estimated; accessibility; safety advisories), getting-there with Google Maps / Apple Maps handoff.
- **Journey** — fastest / scenic / explore-along-the-way route options, corridor stop suggestions with detour minutes, navigation handoff. Declines to silently re-route you, ever.
- **Chat with Lexo** — full conversational companion with interactive place cards in-thread; answers ranked server-side by the same engine; driving-mode keeps responses to two sentences.
- **Saved & collections** — save places, create named collections (“Road trip east”), previously-explored history.
- **Profile** — editable discovery profile, retake questions, nudges & quiet hours & driving mode, **AI inference control** (Auto / On-device / Cloud), privacy center with two-tap reset & full data wipe. All data lives in `localStorage` on the device.
- **Trust** — explicit verified/estimated labeling everywhere factual freshness matters; location never leaves the device; nudges respect quiet hours, frequency caps and driving mode; nothing invented, nothing exaggerated.

## Run it

```bash
npm install
cp .env.example .env.local   # optional — see below
npm run dev                  # http://localhost:5173
```

**Without any keys** everything works: the UI is complete and Lexo answers from its curated offline brain (badges read “Offline Lexo”).

**With live hybrid inference**, create a Firebase project (DAWNIK-owned account), enable **Firebase AI Logic** (Gemini Developer API or Vertex AI backend), add a **Web app**, and set:

| Variable | Purpose |
| --- | --- |
| `VITE_FIREBASE_API_KEY` … `VITE_FIREBASE_APP_ID` | Web app config (public client identifiers — not secrets) |
| `VITE_FIREBASE_CLOUD_MODEL` | Cloud model for the hybrid fallback (default `gemini-3.8-flash`) |
| `VITE_RECAPTCHA_SITE_KEY` | **Firebase App Check** — required for the hackathon; activates automatically when present |

On a Chrome build with Gemini Nano enabled (chrome://flags → Prompt API / `chrome://components` → optimization guide), Auto mode runs inference on-device; everywhere else it falls back to the cloud seamlessly. See `.env.example` for the full annotated template.

## Architecture

```
src/
├── App.tsx                  App shell: responsive sidebar/bottom-nav, tab switching, overlay stack, trip banner, chat FAB
├── state/AppContext.tsx     Global state: profile, prefs, saved, collections, toasts
├── data/places.ts           Curated world guide (10 real, hand-checked places across 7 continents, verified/estimated flags; elsewhere is an honest global shell, not fake picks)
├── data/onboarding.ts       Blueprint Parts A–I question bank + profile derivation
├── lib/
│   ├── firebase.ts          Firebase app + App Check (env-gated)
│   ├── auth.ts              Firebase Authentication — email/password + Google + Apple (env-gated)
│   ├── sync.ts              Firestore mirror: profile/saves/collections/notes (local-first, env-gated)
│   ├── ai.ts                Firebase AI Logic hybrid inference + offline fallback brain + field-note grading + co-pilot lines
│   ├── route.ts             OSRM driving route + step maneuvers (straight-line fallback) — powers NavMode & the Journey preview
│   ├── tripCompanion.ts     Co-pilot engine — corridor scan, halfway/almost milestones, offline narration lines
│   ├── voice.ts             Web Speech API — on-device speech synthesis (en-NG/GB) + speech recognition
│   ├── discovery.ts         Transparent on-device ranking engine (person × place × moment)
│   ├── geo.ts               haversine, generous travel estimates, corridor math
│   ├── globalLocation.ts    Global anchors — key-less OSM Nominatim search, curated-coverage checks
│   └── storage.ts           localStorage persistence — nothing leaves the device
├── screens/                 Onboarding, Home, Explore, Map, Saved, Profile,
│                            PlaceDetail, Journey, Notifications, ChatSheet
└── components/              Mascot (inline-SVG, 4 moods), LocationPicker (global anchor search), PlaceCard, BottomNav, …
```

**Design language** — rebuilt to the linked Figma “Aspen Travel App Exploration” mobile system (cream `#F9F9F2` canvas, ink `#233D32`, sage `#EAF0E3` action circles, white 24px cards, Manrope display / Inter body, lowercase `lexo` wordmark) with Lexo’s colour carried over as the only brand palette (Sage `#2E3B30` deep end, Tangerine `#E2703A`, Apricot `#F2A65A`); the desktop/website UI (Landing + sidebar shell) is derived from the same mobile system rather than invented separately. Mascot-led 3D stills and curated launch photography carry the visual storytelling; the mascot appears where it means something (welcome, loading, saves, greetings) — never as decoration. The curated guide roams with you — ten hand-checked places worldwide; Lexo’s positioning and anchor system are global end to end.

## The judging checklist, mapped

| Criterion | Where to look |
| --- | --- |
| **Technological implementation** | `src/lib/ai.ts` — InferenceMode.PREFER_ON_DEVICE + ONLY_ON_DEVICE + ONLY_IN_CLOUD; `inferenceSource` surfaced in the UI on every AI response; App Check wired in `src/lib/firebase.ts`; ranking runs on-device; MapLibre GL map; Uber H3 hex coverage grid (Apache-2.0, computed on-device); cached AI responses |
| **Design** | The full product: onboarding → discovery → place → journey → saved → profile; coherent personality (mascot, copy, empty states, error states, driving guard) |
| **Potential impact** | Designed around a real, universal problem (the discovery tax — hours of research for one outing) with a a hand-checked world guide instead of invented POIs; works offline for low-data settings |
| **Quality of the idea** | A discovery companion that understands *the person × the environment × the moment* — not a POI search. Hybrid inference is load-bearing: private on-device chat + deep cloud stories |

## Honest limits (V1)

- Place coordinates are approximate; hours/prices are flagged **≈ Estimated** by design. Lexo tells you to double-check instead of inventing confidence.
- **Stories nearby** — live from Wikipedia's GeoSearch: article links with coordinates near your anchor, tagged “unverified”. Lexo never vouches for them; open and read.
- **World POI data layers** — see [docs/world-poi.md](docs/world-poi.md): (2) a reproducible static pack builder (`scripts/build-world-poi.mjs`) and (3) a self-hosted Supabase POI service (`supabase/functions/world-poi/`) that caches OSM finds server-side and gets smarter with use. OpenStreetMap attribution ships in the footer either way.
- **Live radar — OpenStreetMap, anywhere on Earth**: in addition to the hand-checked world guide (22 places across 7 continents), Explore shows real, notable named places near any anchor via the key-less Overpass API — ranked by distance + notability (Wikipedia/Wikidata tags), cached on-device, never presented as verified: labeled “Live · OpenStreetMap · not hand-checked” everywhere it appears, in the map layer, in the co-pilot, and in nudge previews.
- **Global coverage is staged honestly**: every country/city can be selected as Lexo’s anchor (map, weather context, chat, planning) via device GPS or key-less OpenStreetMap search; the curated, fact-checked place cards cover ten places worldwide. Elsewhere Lexo says so instead of inventing “hidden gems.”
- No backend yet: accounts, saved places and chats are device-local. Firebase Auth + Firestore are the next milestone, not this one.
- Navigation is handoff (Google/Apple Maps), deliberately — Lexo discovers, sat-navs navigate.
- Photo credits: `docs/CREDITS.md`.

## Submission artifacts

- `docs/demo-script.md` — 3-minute video script showing both inference paths
- `docs/firebase-setup.md` — step-by-step Firebase (AI Logic, Auth, Firestore, Storage, App Check) + rules
- `docs/submission-text.md` — Devpost text draft (Firebase AI Logic usage, features, value)
- `LICENSE` — Apache-2.0

---

*The world is more interesting than the destination. Lexo helps you find it.*
