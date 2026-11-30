# Devpost submission text — draft

**Project name:** Lexo — a more human way to experience the world
**Platform:** Web (Chrome)
**Built with:** Firebase AI Logic (hybrid inference) · Gemini Nano (on-device) · Gemini 3.8 Flash (cloud path) · Firebase App Check · React · TypeScript · Vite · MapLibre GL · Uber H3 · OpenStreetMap · OSRM routing

## What it does

Lexo is a location-aware discovery companion for people who believe there's always something interesting around the corner. Instead of searching a directory of "attractions", you tell Lexo about yourself — a short five-part conversation about what catches your eye, what you'd actually do, and how far you'll travel — and it builds a **discovery profile** on your device.

From there, your home screen simply says *"Something caught my attention…"* and shows you a real place near you, chosen for you. Open any place and Lexo explains why it's worth your time, then tells you the story behind it. Ask the companion for "somewhere peaceful" or "somewhere with a story" and it replies conversationally with interactive place cards — never encyclopedia paragraphs. Save places into collections, get nudged only when something genuinely lovely is nearby (quiet hours and driving mode respected), or take the scenic route with suggested stops along the way.

## How we used Firebase AI Logic

Hybrid inference is the backbone of the product, not a checkbox:

- **On-device path:** every AI response defaults to `InferenceMode.PREFER_ON_DEVICE` — Gemini Nano in Chrome serves the quick, private, offline-capable moments: warm two-sentence place intros, conversational chat, profile-aware reasoning.
- **Cloud fallback:** longer-form generation (the 150–200 word *"A little story behind this place"*) and any environment without Nano falls back to Gemini in the cloud — automatically, via the same `getGenerativeModel` call site. Nothing about the UX changes.
- **Mode control:** Profile → How Lexo thinks lets users force Auto / On-device only / Cloud only live, and every AI block in the interface carries a visible provenance badge so you can always see which path served it. The response's `inferenceSource` is read straight from the Firebase AI Logic SDK.
- **Firebase App Check** (reCAPTCHA v3) is wired and activates automatically when the site key is present.
- Responses are cached (TTL) to keep repeat views instant and kind to quota.

## Why hybrid, specifically

A discovery companion should work on the bus, in traffic with no signal, and on a cheap data plan — that rules out cloud-only. But "AI that runs anywhere" that can never produce a 200-word story about a 400-year-old prison-turned-nightclub does the product a disservice — that rules out on-device-only. Firebase AI Logic's hybrid mode is exactly the middle path Lexo needs, and it shows in the UI on every answer.

New in this build: **trip mode** (in-app GPS journey tracking with arrival detection and automatic driving-mode answers), **field notes** (visitors grade places with photo evidence; Firebase AI Logic verifies each note and awards creator points), **Firebase Authentication + Firestore sync**, and a fully **responsive** layout from phone to laptop.

## What makes it different

Lexo is built on three principles from the product brief: **the person, the environment, the moment**. Recommendations aren't "what's closest" or "what's popular" — they're weighted against a discovery profile you control, an environment the app is honest about (verified vs estimated info, always labelled), and the moment you're actually having. And when Lexo isn't sure of something — hours, prices, access — it says so out loud instead of manufacturing confidence.

## V1 scope

Real product, real data: 10 curated places across the world (Machu Picchu to Moraine Lake) with stories, practical info, safety notes and verified/estimated confidence labels; onboarding → profile; discovery home; explore with experience-led intents; map; place details; conversational companion; journey planner with scenic detours and Google/Apple Maps handoff; saved places and collections; nudge settings with quiet hours and driving mode; full privacy controls (reset personalization / delete all data) — all offline-first, all on-device.

## The road from here

Firebase Authentication + Firestore sync, live place data with verified sources, background-location nudges, a Chrome extension, Voice — all on top of the same hybrid inference core. The intelligence layer is shared; the surfaces multiply.

*The world is more interesting than the destination. Lexo helps you find it.*
