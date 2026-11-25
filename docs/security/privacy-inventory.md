# Privacy purposes and data inventory

Proposal D31. The operator must confirm controller/processor roles and lawful bases before collecting production personal data. These are proposed purposes, not a completed legal assessment. RA 10173 distinguishes ordinary from sensitive personal information and requires transparency, legitimate purpose and proportionality. [Sections 11–13](https://privacy.gov.ph/data-privacy-act/).

## Processing inventory

| Data / location | Purpose / recipients | Proposed basis and minimization |
| --- | --- | --- |
| Email, Auth credentials, account ID, display name; Supabase | Sign-in, recovery, contributor service; authorized account operations only. | Necessary service/contract processing where applicable; display name optional, email never public. Auth handles passwords; the app stores no password. |
| Near-me coordinates; device/request memory | Requested nearby search; API and map provider. | Specific informed opt-in for location processing; OS permission alone is not the complete notice/consent record. Do not retain search coordinates. |
| Saved routes; device only | Offline directions for the traveler. | User-requested local function; exclude cloud backup and automatic saved-ID uploads. Manual update checks disclose selected IDs transiently. |
| Claims, draft contact, evidence, reports; private database | Authority review, corrections and abuse prevention; authorized reviewer. | Service necessity/legitimate interest subject to assessment; bounded evidence, no identity documents or unnecessary sensitive details. |
| Public photos/contact/location; reviewed revisions | Destination discovery and contacting a listing. | Confirm rights and applicable basis before publication; personal phone numbers and sole-trader details remain personal data. Prefer business contact channels; consent where relied upon must be withdrawable. |
| Security/audit data; restricted logs | Protect accounts, investigate incidents, demonstrate decisions. | Assessed legitimate interest and applicable obligations; no bodies, tokens, coordinates or saved-route lists. |
| Privacy cases/exports; restricted workflow | Verify and fulfill rights. | Applicable legal obligations; minimize verification evidence, restrict access, expire downloads. |

For legitimate interest, document purpose, necessity and balancing against the person's rights; it is not a blanket fallback for every field. [NPC Circular 2023-07](https://privacy.gov.ph/wp-content/uploads/2024/01/NPC-Circular-No.-2023-07_Guidelines-on-Legitimate-Interest_13-December-2023.pdf). Do not silently switch consent-based processing to legitimate interest after withdrawal. Separate optional consent from account terms; withdrawal must be comparably easy. [NPC consent rules](https://privacy.gov.ph/wp-content/uploads/2023/11/NPC-Circular-No.-2023-04_Guidelines-on-Consent_07Nov2023.pdf).

## Notices and processors

Provide a layered notice at account creation, location activation, public-contact/photo submission and privacy requests. Identify the controller/DPO contact, purposes/bases, mandatory/optional fields, recipients, countries, retention, rights and complaint route. Record notice/consent version and action without storing GPS; collection and withdrawal must be auditable where consent is the basis.

Before launch inventory Supabase hosting/Auth/Storage/backups, transactional email, tile provider and any crash service: legal entity, role, region/subprocessors, contractual safeguards, access, incident notice, deletion and log retention. A local server region alone does not prove all processing stays in-country. EAS/GitHub receive build artifacts; prohibit production personal data in builds/test fixtures.

Disable optional analytics/marketing in the pilot. Public notices must explain that published information and downloaded offline copies may remain with recipients after withdrawal; minimize personal information before publication. Requests from pictured people, nonusers or representatives must not require account creation. The [rights workflow](privacy-requests.md) supplies that alternative.
