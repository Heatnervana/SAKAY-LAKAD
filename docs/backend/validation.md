# Validation contract

Implement shared schemas under `supabase/functions/_shared/contracts/` after approval. Requests use nested Zod `strictObject` schemas so unknown keys fail rather than disappear. Responses accept additive fields while validating required fields/types; server projections still enforce privacy. [Zod object behavior](https://zod.dev/api#objects).

## Schema families

| Schema | Rules |
| --- | --- |
| Identifiers/concurrency | UUID resource/key values; positive integer edit versions; exact status enums; bounded UTC timestamps. No coercion from booleans/strings to numbers. |
| Point | Finite numeric longitude −180…180, latitude −90…90; explicit named fields, converted to longitude/latitude order for PostGIS. |
| Money | Nullable integer centavo bounds, each ≤2,000,000,000; both null or `0≤min≤max`; basis required when known; positive coversPeople ≤20 when supplied. |
| Route/leg | Enumerations from [content model](../database/content-model.md); max 8 routes/place, 20 legs/route; contiguous sequence 1…N; finite nonnegative integer meters ≤1,000,000 and travel/wait minutes ≤1,440. |
| Fees/offers/photos | Max 40 prices, 12 offers, 12 photos per revision; unique IDs/orders; valid date intervals; exact same-place asset/route references. |
| Text/JSON | Names ≤160 characters, descriptions ≤5,000, notes/evidence ≤2,000, alt text ≤500, hours/contact ≤8 KiB each. Trim text; reject empty required strings/control characters. |
| Party context | partySize 1–20; unitsByCharge maps this revision's vehicle/group/item [charge keys](summaries.md) to integers 1–20; reject duplicates, foreign references, person-basis overrides and known-capacity violations. |
| Payload | JSON only; streaming body cap 512 KiB, including nested content; no compressed request bodies; reject excess before full parsing. RPC repeats serialized-size/nesting/array checks. |

Draft schemas allow explicitly null incomplete content fields; identity and scalar bounds remain enforced. Submission schemas require place identity/location, at least one route, origin/destination points/names, source, effort 1–5 for every leg, landmarks and complete field presence with explicit nulls for unknown fares/times. Signboard, parking and access fields may be marked unknown; never invent them. Photo references must be ready and rights-confirmed.

Hours: nullable, or timezone `Asia/Manila` with seven weekday entries containing closed flag and ≤2 nonoverlapping intervals in minutes 0–1,440; split overnight intervals across days. Contact: nullable, or reviewed public email/phone/HTTPS URL plus rights/purpose confirmation. Permit no HTML, executable URLs or user-supplied Storage paths.

Money basis enums are person/vehicle/group/item; legs exclude item. Categories, modes and availability use the Phase 3 sets. Direction/variant changes require a new stable route ID. Photo paths, author/reviewer, timestamps, computed summaries and workflow fields are server-owned. Verification/fare timestamps cannot be future-dated; null means unverified. Offers can start in the future and must be labeled accordingly.

## SQL parity and publication

RPCs repeat request/nested-key allowlists, numeric/string/byte limits, enum checks and relationships independently of Edge Zod. Verify hosted Data API ingress caps: SQL byte checks occur after parsing and cannot replace transport limits. Constraints enforce row facts; transactions enforce cross-row completeness/immutability. Compare shared valid/invalid fixtures against both validators, including direct PostgREST calls. Client validation grants no authority.

For own-vehicle routes require explicit fuel/toll/parking entries: unknown or documented values, including an explicit zero when no charge applies. Do not silently omit required transport expenses. Whole-listing publication revalidates child counts, contiguous legs, asset ownership/readiness and the approved management claim. Aggregate overflow, incompatible snapshot versions and incomplete arrays fail with typed errors; preserve prior valid snapshots.
