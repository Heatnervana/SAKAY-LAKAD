# Sakay Lakad: Phase 8 deployment

2026-11-17 · Proposal D33 in [decisions](decisions.md). Deployment design only: no accounts, subscriptions, infrastructure, workflows or releases have been created.

**Current scope, D35:** [local project mode](project-mode.md), with no deployment spending. Everything below describes a deferred production option; paid services are not prerequisites for building the project.

## Deferred pilot setup

Use Expo native builds, Supabase for the application backend, and licensed online basemaps. Keep development local; use separate hosted staging and production projects. GitHub Actions runs the [Phase 7 gates](testing/ci-gates.md); an operator releases a verified candidate after reviewing the evidence.

| Area | Proposed choice and detail |
| --- | --- |
| Environments | Local Supabase plus two hosted Pro Micro projects; distinct app identities, credentials and data. [Environment contract](deployment/environments.md). |
| Maps and email | Stadia Maps Starter with MapLibre; Amazon SES transactional SMTP. [Provider conditions](deployment/providers.md). |
| Delivery | GitHub Linux/macOS checks, EAS native builds, store beta tracks and controlled release. Pilot app-code updates use new binaries. [Delivery sequence](deployment/delivery.md). |
| Recovery | Daily database and sanitized-photo recovery sets, independent erasure ledger, isolated restore drills. [Backup and restore](deployment/recovery.md). |
| Operations | Provider dashboards, bounded server metrics, store crash reports and named responders. [Monitoring and response](deployment/operations.md). |
| Budget | No current deployment spend. Earlier paid-service figures remain [future estimates](deployment/costs.md). |
| Distribution | Account ownership, privacy disclosures, testing eligibility and signing checks. [Store readiness](deployment/distribution.md). |

## Release sequence

1. Verify native compatibility, environment separation, processor conditions and account ownership.
2. Pass empty/upgrade database tests; rehearse migrations, backup and restoration on synthetic staging data.
3. Apply compatible production migrations and backend contracts before dependent app binaries.
4. Test the exact release artifact on physical Android/iOS devices; complete all applicable AC01–AC08 evidence.
5. Run a closed pilot with verified destination content and reachable support. Expand only after the [delivery observation gate](deployment/delivery.md).
6. Retain compatible server contracts for installed clients. Recover using the tested procedure when required; app rollout cancellation does not remove an already installed binary.

## Remaining release evidence

The municipality, legal operator, service account owner, privacy contact, independent content reviewer and supported physical devices remain unspecified. Their absence does not prevent planning; it prevents treating the app as ready for production.

Before collecting personal data, resolve processor regions, diagnostic retention, backup expiry, sender-domain ownership and notice wording. Verify map cache limits, hosted upload expiry, image-worker limits, spend controls and the complete restore drill. These remain tests or operator decisions, not claims established by reading provider documentation.

Native build queues, store review and account verification affect elapsed delivery time. The budget is a proposal, not spending authorization or a guaranteed bill. [Phase 6 controls](06-security.md) and [Phase 7 testing](07-testing.md) remain release requirements.

[Phase 9](09-roadmap.md) defines local implementation slices. Public deployment remains deferred under D35; app implementation follows explicit approval.
