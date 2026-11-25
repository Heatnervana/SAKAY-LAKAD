# Environments and credentials

Future deployment reference. [D35 project mode](../project-mode.md) defers paid services and hosted release checks; these are not prerequisites for the current local project.

Proposal D33. This refines [Phase 2](../02-architecture.md): development uses an isolated local Supabase instance; shared staging and production use separate hosted projects. Add a hosted development project only when a concrete integration requires it and its cost is recorded.

## Environment contract

| Environment | Identity and data | Delivery |
| --- | --- | --- |
| Development | App ID suffix `.dev`; local synthetic Auth/database/Storage. Separate local draft/session namespace. | Expo development client; Android locally, iOS on available macOS hardware/runner. |
| Staging | App ID suffix `.staging`; hosted synthetic accounts/content only. | Preview builds, isolated redirects and map/SMTP credentials. |
| Production | Operator-owned final app IDs; verified publications and authorized accounts. | Store beta/release builds against the production backend. |

Final bundle/package IDs depend on confirmed ownership; reserve them before signing. Show environment labels on nonproduction builds. Never copy production users, drafts, photos or session tokens into staging.

Use one EAS project per app variant, with matching development/preview/production environment selections. Reserve distinct channel names for future updates; remote app-code updates remain disabled during the pilot. Builds contain the intended environment explicitly. [Expo environment model](https://docs.expo.dev/eas/environment-variables/).

Propose Supabase's specific Singapore region, `ap-southeast-1`, for both hosted databases. Confirm availability and real Philippine latency before provisioning; a primary region does not constrain every processor/subprocessor location. [Region selection](https://supabase.com/docs/guides/platform/regions).

## Secrets and access

Client configuration contains only public endpoints, publishable Supabase credentials and the deliberately extractable map-access key described in [providers](providers.md). Values bundled with the app cannot protect privileged access. [Expo public variables](https://docs.expo.dev/guides/environment-variables/).

Keep service-role credentials, database passwords, SES SMTP credentials, signing keys, backup keys and store API credentials server-side or in a restricted credential vault. Scope by environment and task; prohibit secrets in artifacts, screenshots and command logs. Prefer short-lived cloud identity for backup jobs. Document rotation owner, dependent service and verification steps.

Require MFA for provider administrators. The operator owns recovery codes and signing credentials; do not make a developer's personal account the only recovery route. App moderator roles remain separate from infrastructure administration.

Use exact Auth redirect allowlists, environment-specific callback schemes and validated links. Verify confirmation/recovery links cannot authenticate the wrong app variant. Production SMTP uses a verified sender domain; staging restricts recipients to designated testers.

## Configuration evidence

Before each release, record project references, app IDs, environment selection, schema version, backend commit, artifact hash and signing identity. Automated checks reject cross-environment combinations. Inspect the installed artifact for unintended URLs, credentials, debug menus and test hooks.

Recovery needs an operator-controlled maintenance gate outside the database being restored. Exercise denial through Edge, direct RPC and Storage signing paths; frontend hiding alone is insufficient. Preserve device-local directions during service outages. No environments or credentials are configured by this document.
