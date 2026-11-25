# Incident response and notification

Proposal D31. Assign an engineering responder, controller/DPO decision-maker and reachable backup contact before production. A solo operator may hold several roles but must document escalation and absence coverage.

## Response sequence

1. **Record:** capture discovery time, facts, affected systems and suspected data in a restricted case; preserve relevant redacted logs. Distinguish suspicion, evidence and unknowns. Do not paste secrets or personal records into ordinary issue trackers.
2. **Contain:** disable affected RPC/signing paths, revoke sessions or compromised keys, freeze publication if needed and isolate worker access. Stop further disclosure while preserving evidence; do not wipe the only useful logs.
3. **Assess:** identify subjects/data, acquisition, likely harm, time window, processor involvement and notification threshold. Record the basis for both reportable and nonreportable decisions; reassess when new evidence arrives.
4. **Notify when required:** the controller owns NPC and affected-subject notification even when a processor caused the breach. Prepare the nature of the incident, affected data, measures taken, contact and practical precautions. Use secure individual communication; seek NPC authorization where alternative notice/postponement is needed.
5. **Recover:** fix the cause, rotate/reissue credentials, restore only after deletion-ledger reconciliation and security checks, monitor recurrence and document follow-up measures.

## Philippine reporting rules

The notification test concerns sensitive personal information or information enabling identity fraud, reasonably believed acquired by an unauthorized person, with likely real risk of serious harm. Assess all applicable elements and circumstances; not every technical error is automatically notifiable. [DPA IRR, section 38](https://privacy.gov.ph/implementing-rules-regulations-data-privacy-act-2012/).

For a breach requiring notification, the NPC and affected subjects generally must be notified within 72 hours of knowledge or reasonable belief, not after a completed investigation. Initial available information may be supplemented; do not use uncertainty to reset the clock. Circular 16-03 provides narrow delay/exemption rules and a fuller report within five days of notification unless extended. [Circular 16-03, sections 11–18](https://privacy.gov.ph/wp-content/uploads/2022/01/sgd-npc-circular-16-03-personal-data-breach-management.pdf).

NPC currently accepts breach notification forms through DBNMS; retain its receipt and update the existing case rather than creating duplicate reports. Follow current instructions and coordinate regulator contact through the DPO. [NPC breach-reporting procedure](https://privacy.gov.ph/pips-and-pics/breach-reporting/).

## Evidence and drills

Keep scoped investigation holds and access logs; record all incidents for the applicable annual reporting process. Processor contracts must support prompt escalation with enough information for the controller's legal clock.

Exercise stolen moderator session, exposed upload URL, cross-account RPC leakage and restored deleted-account scenarios using synthetic data. Verify contact ownership, discovery timestamps, containment commands, prepared notices, restore suppression and the decision record. An exercise must not send real regulatory/customer notices.

Phase 8 selects monitoring channels and operational tooling. No monitoring service, emergency contact, drill or notification has been activated by this plan.
