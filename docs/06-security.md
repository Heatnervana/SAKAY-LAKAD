# Sakay Lakad: Phase 6 security and privacy

2026-11-17 · Proposal D31 in [decisions](decisions.md). Design review only: no policies, encryption, deletion jobs or incident procedures have been implemented or exercised.

## Assets and boundaries

Protect account/session secrets, private drafts, authority evidence, reports, original photos, privacy requests and publishing authority. Published destination information is intentionally public; a traveler's choice of saved destinations remains private device data.

Trust boundaries are device↔Auth/API, caller↔PostgreSQL/RLS, application↔Storage/signing workers, operator↔privileged maintenance, and service↔processors/backups. Treat the mobile client, all submitted fields, signed URLs and third-party callbacks as untrusted inputs. Encrypted storage cannot protect information already visible to someone controlling an unlocked or compromised device.

## Threat model

Priorities are provisional risk assessments, not measured exploitability.

| Risk | Priority | Control and required evidence |
| --- | --- | --- |
| Cross-owner/private-data access | High | Parent-bound RLS/RPC checks; negative tests across accounts, roles, joins and object paths. |
| Account takeover or stale privilege | High | Verified identity, server MFA, current role/session checks; revoked-session and recovery tests. |
| Fraudulent publication | High | Independent review, immutable ordinary revisions, concurrency locks and audit; self-review/race tests. |
| Malicious media or leaked links | High | Bounded quarantine/decoder, sanitized derivatives, path-bound short reads; hostile upload/expiry tests. |
| Lost device or backup leakage | High | Separate encrypted private storage, backup exclusions and cleanup; inspect actual device files/restores. |
| Spam, quota bypass, retry duplication | High | Direct-RPC limits, idempotency and ingress bounds; concurrent abuse/timeout tests. |
| Excessive collection or failed erasure | High | Purpose inventory, manual saved-route checks, retention jobs and restore suppression; end-to-end rights tests. |
| Dependency/release compromise | High | Locked reviewed dependencies, secret scanning, protected release access and compatible signed updates; Phase 8 verification. |
| Misleading stale directions | Medium | Explicit age, origin and unknowns; reviewed corrections and offline notices; AC02–AC05 tests. |

## Control specifications

- [Access and session review](security/access-review.md): permissions, RLS and service boundaries.
- [Device permissions and storage](security/device-permissions.md): location, keys, deep links and backup behavior.
- [Media hardening](security/media-hardening.md): staging, processing and cleanup.
- [Privacy inventory](security/privacy-inventory.md): purposes, proposed bases and processors.
- [Retention schedule](security/retention.md): proposed periods, holds and backup limits.
- [Rights workflows](security/privacy-requests.md): verification, export, correction and deletion.
- [Philippine release obligations](security/legal-readiness.md): official sources and unresolved operator facts.
- [Incident response](security/incident-response.md): triage, containment and reporting.

Use relevant [OWASP MASVS](https://mas.owasp.org/MASVS/) storage, cryptography, authentication, network, platform, code and privacy controls as a review checklist. Record applicability and evidence rather than claiming a certification or equating a scanner result with security.

## Release gates

Before production personal-data collection, name the controller/DPO, resolve applicable registration, approve the privacy impact assessment and notices, and verify processor contracts/regions. Before release, demonstrate RLS/Storage denial tests, native key/media cleanup, rights fulfillment, backup deletion handling and an incident drill. No unresolved high-risk finding may pass without remediation and recheck.

A solo developer still needs an independent reviewer for their own submitted listings. Phase 7 defines the tests; Phase 8 verifies providers and operations. This planning phase establishes neither legal compliance nor production security.
