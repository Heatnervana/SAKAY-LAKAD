# Current scope: local project, no deployment spending

Confirmed user constraint D35: this is a project for now; deployment spending is deferred. This overrides paid-service prerequisites in the earlier planning proposals.

## Work now

- Build the native app locally after implementation approval, starting with navigation and the offline traveler demonstration.
- Use existing hardware and tools whose licensing permits use without a new payment. Start with Android on the current Windows machine; retain the Android/iOS architecture.
- Use clearly labeled synthetic destinations, bundled images and local map geometry. A map demonstration is not verified live basemap coverage.
- Run local Supabase/Auth/Storage when the available machine and permitted container tooling support it. Use local email capture for authentication testing. Until that environment works, keep the sample-data adapter and report backend integration as pending.
- Run available unit, database and native checks locally. Keep private-data safeguards, validation and accessibility in the implementation.

## Deferred work

Paid hosting, map subscriptions, GitHub upgrades, cloud runners, AWS services, domains, paid email and app-store enrollment are future deployment options. Do not activate billing or purchase them to satisfy a current development task. Any optional free hosted service needs verified terms and limits before use; none is required for the first demo.

Use existing iOS access if available without new spending. Otherwise record iOS build/device evidence as deferred and continue local Android work. The same applies to provider-specific expiry, cloud backups, store distribution and production monitoring. Do not describe those checks as passed or claim production readiness.

## Roadmap interpretation

I00–I07 progress by their local demonstration results and applicable checks. Missing paid/cloud/iOS infrastructure does not block the next local slice; failing implemented local behavior still does. Record each slice's local result separately from remaining release evidence.

I08 public pilot/release is deferred until the user chooses deployment. Its legal, provider, security and device requirements remain future release gates. Development uses synthetic data; no live customer service is implied.

The [earlier cost estimate](deployment/costs.md) is a future reference, not a current budget. This note changes scope and spending constraints; it does not itself authorize scaffolding or installation.
