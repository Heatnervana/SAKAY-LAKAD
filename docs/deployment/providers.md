# Map and email provider conditions

Future deployment reference. [D35 project mode](../project-mode.md) defers paid services and hosted release checks; these are not prerequisites for the current local project.

Proposal D33; official pages checked 2026-11-17. Selection remains subject to native integration, billing and privacy verification.

## Online basemaps

Propose Stadia Maps Starter with Alidade Smooth/light and dark vector styles in MapLibre. Stadia documents MapLibre React Native integration. [Native support](https://docs.stadiamaps.com/native-multiplatform/overview/). The paid plan avoids relying on a noncommercial-use exemption; prices are in [costs](costs.md).

Keep provider attribution prominent and accessible: Stadia Maps, OpenMapTiles and OpenStreetMap with appropriate links. Preserve style-supplied credits. [Attribution requirements](https://docs.stadiamaps.com/attribution/).

Use separate map credentials per environment. Native apps use API keys; client keys remain extractable. [Authentication](https://docs.stadiamaps.com/authentication/), [security model](https://docs.stadiamaps.com/guides/securing-your-integration/). Keep keys out of source control, restrict available services where supported, disable optional overages, monitor usage and rehearse revocation. Rotation may require a replacement binary; map failure must leave discovery lists and saved directions usable. A public client key is never an authorization credential for Sakay Lakad data.

Propose a 50 MiB evictable tile cache, separate from saved-route images. Provider documentation permits up to 100 MB per device with an active subscription and requires honoring cache headers/revalidation. [Caching conditions](https://docs.stadiamaps.com/tutorials/offline-maps-with-flutter-maplibre-gl/). Verify those conditions against the effective agreement and locked native renderer before enabling disk caching. Clear cached tiles if licensing ends. Do not create downloadable map regions or promise offline basemaps.

Offline Saved screens do not mount network-capable map components. Map denial, quota exhaustion and unavailable styles show a fallback without blocking text. Test P05 with real styles, glyphs, sprites, attribution and permitted cache behavior. Do not substitute public community tile servers when a paid quota is exhausted.

Search destinations in our database; omit provider geocoding/routing. Tile requests reveal network address and viewed area to the provider. Explain this in the notice; do not attach account IDs, saved lists or GPS telemetry to requests.

## Transactional email

Propose Amazon SES SMTP in Singapore for account confirmation/recovery and necessary service notices. Supabase's default sender is restricted and unsuitable for production. [Supabase SMTP requirements](https://supabase.com/docs/guides/auth/auth-smtp).

Verify the sender domain, SPF/DKIM/DMARC, reply/support address, production access and bounce/complaint handling. SES sandbox restrictions are regional and prohibit arbitrary unverified recipients. [SES production access](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html).

Disable open/click tracking and message archiving. Never place passwords, private claims or route lists in email; expiring authentication links must follow the tested Auth flow. Configure Auth and sender quotas so repeated recovery attempts cannot create unbounded email costs. Test delivery, expiration, single use and deep-link handling on both platforms before inviting contributors.

## Processor gate

Record effective agreements, countries/subprocessors, diagnostic retention, deletion behavior, security contacts and accepted billing limits for each provider. Confirm the operator's domain ownership and lawful notices under [Phase 6](../security/legal-readiness.md). No provider accounts, keys or messages exist as a result of this plan.
