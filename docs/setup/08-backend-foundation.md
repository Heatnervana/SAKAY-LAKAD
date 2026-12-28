# 08 — Backend foundation: database, access rules and public reads

Built on November 27, 2026 under D42, D45 and D46 in the agent’s Linux cloud workspace (Docker 29.9.3), then saved into the project folder. Nothing was committed, deployed or paid for. It has not run on the Windows PC, which needs Docker and VT-x. The app still reads its bundled samples.

## 1. What exists

- **`supabase/config.jsonc`.** Only the `api` schema is reachable. Email confirmation, 12-character passwords and TOTP are on. Anonymous sign-in is off.
- **Migrations 001–005.** PostGIS and trigram search; 24 tables with row level security; read rules by role; two views of current publications; the public reads. Clients hold SELECT only. GraphQL is removed.
- **Public reads.** `search_places_v1`, `get_place_v1`, `get_route_snapshot_v1` and `get_route_statuses_v1` take one JSON body and return the common envelope. Unknown fields fail. They share a budget of 600 a minute and 10,000 a day.
- **Summaries.** `private.route_summary` follows the [calculation rules](../backend/summaries.md): unknown stays unknown, zero means free.
- **`supabase/seed.sql`.** The app’s seven Demo places and nine routes at ocean coordinates, none marked verified. It only fills an empty database.
- **Tests** in `supabase/tests/database/`: structure, integrity, access, reads, summaries and seed.

## 2. Commands

`npm ci` installs Supabase CLI 3.4.0. Docker must be running.

| Command | What it does |
| --- | --- |
| `npm run db:start` | Starts Postgres 17, Auth, the REST gateway, Storage and a mail catcher. The first run downloads images. |
| `npm run db:reset` | Rebuilds the database from migrations and seed in about 8 seconds. |
| `npm run db:test` | Runs the database tests. |
| `npm run db:lint` | Runs the linter and the advisors. |
| `npm run db:stop` | Stops the stack. |

## 3. Differences from the plans

See proposal D48. Migration 005 holds the public reads; the planned storage rules and `authorize_photos_v1` follow with media.

## 4. Problems and fixes

- The first start failed until migration 001 created the `api` schema the gateway expects.
- A CHECK passes on a null result, so money rules spell out `is not null`.
- A hand-made cursor with an absurd sort key raised a raw error. Each field is checked now.
- Checks that raise were IMMUTABLE, so the planner could run them early. They are VOLATILE now.
- The structure test found an unbounded JSON column and six unindexed foreign keys, now fixed.
- At Philippine latitudes the geography box test reached 3 km past a map box. Search compares longitude and latitude now.

## 5. Verification

| Check | Result |
| --- | --- |
| `npx supabase test db` | 6 files, 336 tests passed. |
| Deliberate breaks | 381: 158 dropped constraints, 52 access rules, 171 read and summary rules. A test caught each. |
| `npm run db:lint` | No errors or warnings. Two intended info notes: server-only tables without a policy, and foreign keys an existing key covers. |
| HTTP as a visitor through the local gateway | Search returned the Demo places; Demo Falls showed ₱120 and 35 minutes. Tables, other schemas and GraphQL were unreachable. |

## 6. Limits and next steps

- A direct call answers HTTP 200 with `ok: false` on an expected failure. Edge functions will map codes to statuses.
- The seed has no accounts. Sign-in, claims, submitted drafts, review, publishing and storage rules come next.
- Public reads queue on one counter row, and map-box search scans every published place. Tune both in Phase 8.
- Whether a free hosted plan allows TOTP is unverified.
