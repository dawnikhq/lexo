# Lexo — 3-minute demo video script (BuildHybrid AI 2026)

Target: ≤ 3:00, English, screen recording + voiceover. Show **both** inference paths and App Check. No third-party logos, no Google endorsement claims.

## Shot list

**0:00–0:12 — Cold open (problem in one line)**
VO: "We built Lexo — a companion that helps you notice the world around you. Not a map. Not a review site. A friend who pays attention."
On screen: Logo → onboarding Screen 01.

**0:12–0:35 — Onboarding (show it's a real product)**
VO: "Meet Lexo. And tell it about you —"
On screen: tap through Parts A, B, D briefly; land on "That sounds about right" profile reveal.
VO: "…it builds a discovery profile — interests, not just categories — and everything stays on the device."

**0:35–1:00 — The spotlight moment (Home)**
On screen: Home — "Something caught my attention…" hero (e.g. Moraine Lake).
VO: "Open the app and it's already noticed something for you — picked from what you told it, not what's popular."
Show: the small **🔒 On-device** badge under the intro line.
VO: "That intro ran on this laptop — Gemini Nano, on-device, powered by Firebase AI Logic."

**1:00–1:25 — The cloud path (place detail → story)**
On screen: tap into the place → scroll to *A little story behind this place*; wait for generation; show **☁️ Cloud** badge.
VO: "Ask for the full story — the kind of thing that deserves a bigger brain — and the same call site falls back to Gemini in the cloud automatically. Same SDK, hybrid inference, one line of config."
Also show: before-you-go block with **≈ Estimated** hours chip + safety note.
VO: "And when Lexo isn't sure — hours, access, safety — it says so. It never invents confidence."

**1:25–1:45 — Chat (prove interaction)**
On screen: open chat FAB → ask "Where can I go this afternoon?" → recommendation cards appear inline → save one.
VO: "It's conversational, it hands you places, not paragraphs of text you have to decode."
Optionally: Profile → How Lexo thinks → flip Auto → On-device only → ask again → badge stays 🔒. Then Cloud only → badge flips ☁️. "Both paths, one product."

**1:45–2:10 — Journey → co-pilot (the differentiator)**
On screen: place → Let's go → Start trip in Lexo. The app drops into a full-screen map — blue route, moving puck, "Turn right onto …" banner, ETA card counting down. Drive (or simulate with DevTools geolocation). On passing a curated place: co-pilot card slides in with photo + community grade. Tap the speaker — Lexo speaks the callout. Tap Schedule → pick "This weekend".
VO: "This is the part nobody else does. Lexo doesn't just navigate — it rides with you. It notices what you pass, tells you why it matters, and books the visit. Voice-first, eyes on the road."

**2:10–2:30 — Reliability story**
On screen: Profile → reset/nudge settings; show quiet hours + driving mode toggles.
VO: "It respects your attention — quiet hours, frequency caps, driving mode — and it's honest about what it doesn't know."
Then: refresh pretending offline (or note narration): "And with no network at all, Lexo still answers — from its own curated field notes, labeled ✎ Offline Lexo."

**2:30–2:50 — Engineering proof**
On screen: split/editor view of `src/lib/ai.ts` highlighting `InferenceMode.PREFER_ON_DEVICE` and `inferenceSource`; then the App Check lines in `src/lib/firebase.ts`; then the repo About section showing the Apache-2.0 license.
VO: "Firebase AI Logic is load-bearing — hybrid mode, on-device preferred, cloud fallback, App Check enforced. Apache-2.0 licensed, public repo."

**2:50–3:00 — Close**
On screen: mascot + tagline.
VO: "Lexo. The world is more interesting than the destination."

## Recording notes

- Use Chrome with Gemini Nano enabled for the on-device shots; record cloud fallback by toggling Profile → Cloud only.
- Pre-warm the AI caches (open the demo places once before recording) so the video never stalls on generation.
- The world guide works from anywhere — try anchoring near any hand-checked place (or “Use my current location”) to see nearby picks ranked for you.

- **The live radar moment**: anchor somewhere outside the world guide — the Explore screen shows real named places from OpenStreetMap with “Live · unverified” tags, or toggle 📡 Live radar on the Map. Everything is tagged unverified; the world guide stays clearly separate above it.
