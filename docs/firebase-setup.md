# Firebase integration — start here

This is the step-by-step for turning Lexo from its offline demo brain into a fully-connected product. Everything below uses a **DAWNIK-owned Google account** (never a personal one), per team rules. Budget ≈ 30 minutes.

## 1. Create the project

1. Go to https://console.firebase.google.com → **Add project** → name it `lexo-dawnik` (or `dawnik-lexo` — your call, one project only).
2. Turn **off** Google Analytics (not needed for the hackathon; keeps you on the free tier).
3. Upgrade to the **Blaze** plan only if you need it (Gemini via AI Logic has a free allowance; Blaze is pay-as-you-go and required for some backends — see step 6).

## 2. Register the web app + get the config

1. Project Overview → **</>** (Web) → app nickname `lexo-web`. Do **not** enable Firebase Hosting (we deploy on Vercel).
2. Copy the `firebaseConfig` object. You need these six values:
   `apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId`
3. These are **public client identifiers** — safe in the repo's env, not secrets. Service-account JSON must **never** exist anywhere in this repo.

## 3. Turn on the AI backbone (the whole point)

1. Left nav → **Build → AI Logic** (https://console.firebase.google.com/project/_/ai-logic).
2. Click **Get started** and pick the **Gemini Developer API** backend (fastest; no billing account required to start). It links/creates a Gemini API key **inside** Firebase — you never paste a Google AI Studio key into our code.
3. That's it — the app calls `getAI(app, { backend: new GoogleAIBackend() })` with `InferenceMode.PREFER_ON_DEVICE`.
   - **On-device:** Chrome ≥ 138 with Gemini Nano (chrome://flags → "Prompt API for Gemini Nano" → Enabled; then chrome://components → "Optimization Guide On Device Model" → Check for update, or wait for the model to download). Judges on such machines see **🔒 On-device** badges.
   - **Everyone else:** the same call transparently falls back to the cloud model (`VITE_FIREBASE_CLOUD_MODEL`, default `gemini-3.8-flash`). Badges read **☁️ Cloud**.
4. **App Check** (required for submission): AI Logic pane → **App Check** → register your web app with **Fraud Defense (formerly reCAPTCHA Enterprise)** — Classic reCAPTCHA v3 is deprecated, don't use it. Create the key in the Google Cloud console (Security → reCAPTCHA → Keys → Create key; Website; score-based; domains `lexo-five.vercel.app`, `lexo-dawnik.vercel.app`, `localhost`), then paste its **site key** into `VITE_RECAPTCHA_SITE_KEY`. Keep enforcement **Off** while testing; turn it **On** before submission once you've seen traffic flow.

## 4. Authentication (sign-ups)

1. **Build → Authentication → Get started**.
2. Enable **Email/Password**.
3. Enable **Google** as a provider (Google Cloud will host the OAuth consent — accept the defaults for a hackathon; set app name "Lexo" and your DAWNIK email as support).
4. Authorized domains: `localhost` is there by default — add `lexo-five.vercel.app` (and any custom domain) so the live app can sign users in.
5. The app is already wired: `src/lib/auth.ts` + the account step in onboarding and Profile → Account & cloud. With env values present, "Create my account" creates a **real** Firebase user; passwords are hashed by Firebase, never by us.
6. Sessions persist on the device (`browserLocalPersistence`) — people stay signed in across restarts and only leave when they tap **Sign out**, which clears the session and hands them back the website (`/`). Signing in again from the website (`/signin` or Profile) restores access without repeating onboarding.

### Apple sign-in (only if you want the Apple button live)

Lexo now shows **Continue with Apple** everywhere Google is offered. Apple sign-in needs real Apple credentials — it cannot be honestly enabled from code alone.

1. Have an **Apple Developer Program** membership (paid) and a domain you control for web sign-in (`lexo-five.vercel.app` qualifies if you can verify it in Apple’s portal; otherwise use your own domain).
2. In Apple Developer → **Certificates, Identifiers & Profiles**: create an **App ID** (e.g. `com.dawnik.lexo`) with **Sign in with Apple** enabled; then create a **Services ID** (e.g. `com.dawnik.lexo.web`) with **Sign in with Apple** enabled, and attach the domain + return URL `https://lexo-five.vercel.app/__/auth/handler` (and `https://<your-project>.firebaseapp.com/__/auth/handler`).
3. Create a **Sign in with Apple key** (`Keys` → Apple) and note the **Key ID** and **Team ID**.
4. Firebase console → **Authentication → Sign-in method → Apple → Enable**, paste the **Services ID**, **Team ID**, **Key ID** and the `.p8` private key. Save.
5. Authorized domains remain the same as Google (`lexo-five.vercel.app`, `localhost`).
6. If Apple isn’t configured, the button stays visible but the app shows a plain-language “switches on after the account service is connected” message instead of a crash.

## 5. Firestore (the database)

1. **Build → Firestore Database → Create database** → **Production mode** → location `europe-west1` or the default closest to your users (`eur3`/`nam5` are both fine; latency difference is negligible).
2. Replace the rules with:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Private user document: owner only.
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
      match /{sub=**} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
    }
    // Field notes: any signed-in user can read (community value),
    // only the author can write their own.
    match /fieldNotes/{noteId} {
      allow read: if request.auth != null;
      allow create, update, delete: if request.auth != null && request.resource.data.uid == request.auth.uid;
    }
  }
}
```

3. Data model the app writes (see `src/lib/sync.ts`):
   - `users/{uid}` — `{ profile, prefs, updatedAt }` (mirrors on-device state)
   - `users/{uid}/saved/{placeId}` — `{ savedAt, collectionIds }`
   - `users/{uid}/collections/{id}` — `{ name, createdAt }`
   - `fieldNotes/{noteId}` — `{ uid, placeId, text, tags, aiVerdict, points, photoURL?, createdAt }`
4. Offline behaviour is deliberate: every write is **localStorage first**, then best-effort cloud. The app never blocks on the network; a sign-in on a fresh device pulls everything down.

## 6. Storage (field-note photos)

1. **Build → Storage → Get started** → Production mode, same location.
2. Rules:

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /notes/{uid}/{file} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == uid
                   && request.resource.size < 2_000_000
                   && request.resource.contentType.matches('image/.*');
    }
  }
}
```

3. Photos are downscaled to ≤1024px JPEG client-side before upload (~150 KB) — cheap and fast.

## 7. Wire the env vars

**Local:** `cp .env.example .env.local` and fill all six `VITE_FIREBASE_*` + `VITE_RECAPTCHA_SITE_KEY`.

**Vercel (production):** Project `lexo` → **Settings → Environment Variables** → add the same seven for the **Production** (and **Preview**) environment. Then trigger a redeploy. `VITE_FIREBASE_CLOUD_MODEL` defaults to `gemini-3.8-flash` — leave it unset unless you want a different model.
(As of Nov 2026 `gemini-2.5-flash` is retired — requests were auto-routed from Dec 1 — and `gemini-3.7-flash` is routed to 3.8-flash on the Gemini Developer API, so pin 3.8-flash. `gemini-3.5-flash` and `gemini-3.5-flash-lite` also work.)

**App Check enforcement is mandatory for AI Logic since 2026-11-02** — requests without a valid App Check token are blocked, including builds already shipped. Register the web app under **App Check → Apps** with the same reCAPTCHA key set in Vercel (`VITE_RECAPTCHA_SITE_KEY`), make sure the key allows `lexo-five.vercel.app`, `lexo-dawnik.vercel.app` and `localhost`, and keep **Enforcement → Gemini Developer API (AI Logic): Enforced**. If requests are being rejected while you fix the key, you can temporarily choose **Delay enforcement** in the console (possible only until Jan 21, 2027) — don't leave it delayed.

## 8. Verify end-to-end (5 minutes)

1. `npm run dev`, open the app, complete onboarding → the sign-up step appears **after** the discovery questions → enter a real email + password → check **Authentication → Users** — you should see yourself there.
2. Save a couple of places → **Firestore → users/{your-uid}** — profile + saved docs appear.
3. Open any place → **Leave a field note** with a photo → check **Storage → notes/{uid}/** and the `fieldNotes` collection.
4. Toggle Profile → **How Lexo thinks → Cloud only** and ask Chat something — the badge must read **☁️ Cloud**. Then **On-device** in a Nano-enabled Chrome → **🔒 On-device**. If Nano isn't present you'll see the automatic fallback instead (that's the hybrid design working, not failing).
5. Airplane-mode the tab: the app still opens, Lexo still answers (✎ Offline Lexo) — this is the resilience story for the video.

## What still needs a human (DAWNIK)

- Creating the Firebase project, enabling AI Logic + App Check, and **enforcement flip** before submission.
- Deciding whether `fieldNotes` are world-readable beyond signed-in users (current rules: signed-in only).
- The creator **reward plan** — points are already tracked; the reward design is a business decision, intentionally not invented here.
- Making the GitHub repo public + the DAWNIK handoff (repo transfer Sun 22 Nov per the sprint plan).

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| `auth/invalid-api-key` on sign-in | API key restricted — in Google Cloud Console → Credentials, allow your domains or switch to "Don't restrict" for the hackathon |
| Sign-in works locally but not on Vercel | Missing `VITE_FIREBASE_*` in the Production env, or the Vercel domain not in Authentication → Authorized domains |
| AI calls fail with App Check error | Site key mismatch, or enforcement on before the live domain was verified — turn enforcement off, verify, re-enable |
| On-device badge never appears | Nano not enabled/downloaded on that machine — expected; the cloud path is the same product. Show the toggle in the demo video instead |
| `permission-denied` on Firestore | You're writing as a signed-out user, or the rules above weren't pasted — re-check both |
