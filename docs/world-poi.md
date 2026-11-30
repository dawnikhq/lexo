# World POI — data strategy & operations

Lexo answers "what's interesting near ANY anchor on Earth?" with three layers, always in this order:

| Layer | Source | Verified? | Works offline? |
|---|---|---|---|
| **World guide** (`src/data/places.ts`) | Hand-checked, researched | ✓ Verified story / estimated logistics | ✓ bundled (22 places) |
| **World POI service / live radar** | OpenStreetMap (ODbL) — via self-hosted Supabase cache, static pack, or live Overpass | ✗ Never hand-checked — always labeled `Live · OpenStreetMap · not hand-checked` | ✓ cached results only |
| **Stories nearby** | Wikipedia GeoSearch | ✗ Unverified | ✗ needs network |

## Option 2 — static pack (bundled data)

`scripts/build-world-poi.mjs` sweeps ~85 notable metro hubs worldwide via Overpass and keeps the ~60 most-notable named POIs each (Wikipedia/Wikidata boosted), capped at 4,000 rows → `public/data/world-poi.json`.

```sh
node scripts/build-world-poi.mjs          # needs OPEN internet (not the build sandbox)
```

The app can consume the pack (fetch `/data/world-poi.json`, cache, query client-side). The pack is a generated artifact — not committed (it would bloat the repo and go stale). Regenerate before a hackathon demo or release.

## Option 3 — self-hosted service (Supabase)

`supabase/functions/world-poi/index.ts` is a key-less Edge Function: bbox pre-filter + haversine over `public.world_poi`, then on a miss it queries Overpass **server-side** (egress is unrestricted there), upserts results, returns JSON with `access-control-allow-origin: *` and 5-minute HTTP caching. The service gets smarter every time anyone uses it — a real, self-hosting POI cache. No user data ever enters the table; no secrets in the client (`verify_jwt = false`, public read RLS only).

Deploy (once a project is chosen): apply `supabase/migrations/20261123120000_world_poi.sql`, create the edge function (slug `world-poi`), then set in Vercel/`.env.local`:

```
VITE_WORLD_POI_URL=https://bmkxotymmgkaevdguroy.supabase.co/functions/v1/world-poi
```

The client (`src/lib/live.ts`) calls it via `VITE_WORLD_POI_URL`; any failure falls back transparently to direct Overpass. Nightly refresh = run the builder with `--supabase` in a scheduled GitHub Action (see below) — inserts only, no deletes.

```yaml
# .github/workflows/world-poi-refresh.yml (sketch — needs repo secrets SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY)
on: { schedule: [{ cron: '0 3 * * 0' }], workflow_dispatch: {} }
jobs:
  refresh:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: SUPABASE_URL=${{ secrets.SUPABASE_URL }} SUPABASE_SERVICE_ROLE_KEY=${{ secrets.SUPABASE_SERVICE_ROLE_KEY }} node scripts/build-world-poi.mjs --supabase
```

## Licensing

- OSM data: **ODbL** — © OpenStreetMap contributors. Use/modify/share OK; keep the attribution string (app footer + popups + this doc). We never mirror the planet DB into the repo; we only store a small derived POI extract.
- Wikipedia/Wikidata extracts: CC0/CC-BY-SA — link out, no copying of article text into the app.
- Seeding `world_poi` with the 22 hand-checked world guide places is done via the builder/migration, not by hand.
