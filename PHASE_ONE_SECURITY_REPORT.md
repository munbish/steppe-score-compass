# FOOD BIZ SCORE MONGOLIA — Phase 1 results

Date: 2026-11-29 UTC

## Outcome

Phase 1 security hardening is applied. No tables were deleted or recreated. The existing assessment screens and scoring methodology were not modified. Quick Score, QPay, AI generation and PDF development were not started.

## Every migration applied

1. `0007_phase_one_security_hardening.sql`: access-control hardening, CRM policies and ownership guard, minimal team-contact function, nullable `profiles.work_email`, and supporting CRM indexes.
2. `0008_phase_one_rollback_security_verification.sql`: executable security regression tests. Fixtures, temporary role changes and generated test audit events are rolled back within a sentinel subtransaction. Assertions compare every public table's row count and content fingerprint before and after testing. No permanent test function or public test endpoint was created.

An earlier version of the verification statement failed syntax validation and was rolled back; it was not applied.

## Every RLS policy changed

| Table | Changes |
|---|---|
| `audit_logs` | Removed `Write own audit`. Preserved `Admin read audit`. |
| `recommendations` | Removed `Insert recommendations`, `Update recommendations`, `Delete recommendations`. Preserved organization-scoped `Read recommendations`. |
| `crm_leads` | Replaced `Staff read crm_leads`, `Staff insert crm_leads`, `Staff update crm_leads`, `Staff delete crm_leads` with `Authorized read crm leads`, `Authorized insert crm leads`, `Authorized update crm leads`, `Authorized delete crm leads`. |
| `consulting_projects` | Replaced the four `Staff ... consulting_projects` policies with `Authorized read consulting projects`, `Authorized insert consulting projects`, `Authorized update consulting projects`, `Authorized delete consulting projects`. |

No profile, assessment, financial, scoring-version, organization, membership or storage RLS policy was broadened or changed.

### CRM authorization details

- Super Admin retains global access.
- Consultants can read/create/update/delete unassigned prospective leads with no organization and no project owner, their own prospective leads, and leads in their assigned organizations.
- Another consultant's organization-less private leads are denied. An organization assignment is still authoritative for organization-linked leads; private ownership does not permit access to an unrelated organization.
- Consultants may claim an unassigned lead for themselves. They cannot reassign or release ownership to disclose private leads; administrator reassignment remains available.
- Organization-less projects inherit authorization from their linked lead. A supplied organization must match the linked lead's organization. Projects without a lead require an assigned organization. Orphan prospective projects remain admin-only, rather than becoming visible to every consultant.
- Business Owners and Staff have no CRM access. Authorized consultants retain scoped DELETE access; DELETE was reviewed separately rather than globally disabled.

### Grants, functions and profile privacy

- Removed all anonymous privileges on the 18 private public-schema tables.
- Removed browser-role TRUNCATE, REFERENCES and TRIGGER privileges. TRUNCATE bypasses row-level security, making this revocation important.
- Revoked authenticated/PUBLIC/anonymous INSERT, UPDATE and DELETE on audit logs and recommendations. Authenticated SELECT remains subject to existing RLS. Trusted database triggers and authorized privileged processes remain the write boundary.
- Revoked direct browser execution of trigger-only functions, including signup/membership and validation guards. Trigger execution itself remains intact.
- Reviewed all SECURITY DEFINER functions: each has a fixed `search_path=public`; anonymous execution is denied. Existing tenant helpers remain unchanged.
- Full profiles remain self/admin only. `get_organization_contacts(uuid)` exposes exactly user ID, display name, work email and membership role to organization owners, assigned consultants and Super Admin. Staff and unrelated organizations are denied.
- Added nullable `work_email`, without copying personal/login email into it. Existing contact history remains intact. No team-directory UI or work-email input screen was added in this security-only phase.
- No recommendation generator was added; future trusted generation must validate the caller before using privileged writes.

## Executed tests

### Live database tests — passed

The database verification executed under `SET LOCAL ROLE authenticated`, using each application's role in turn and a temporary user's identity. Tests were not mocked browser-role checks.

1. Super Admin authorized organization, CRM, scoring configuration and audit reads.
2. Consultant assigned client access.
3. Consultant denial of another consultant's private leads/projects; scoped CRUD and unassigned-lead claiming.
4. Business Owner own organization access and CRM exclusion.
5. Staff scoring-configuration and contact-directory denial; authorized assessment editing.
6. Audit INSERT forgery denied; INSERT/UPDATE/DELETE/TRUNCATE privilege checks denied for every role.
7. Recommendation INSERT forgery denied; INSERT/UPDATE/DELETE/TRUNCATE privilege checks denied for every role; authorized reads retained.
8. Foreign organization reads, recommendation reads, contacts and assessment writes denied to non-admin roles.

Additional assertions verified private CRM UPDATE/DELETE denial, private-project link spoofing denial, minimal contact field readback, ownership-release denial, all 70 answers saved and score=100, coverage=100 and food-cost KPI=30 for revenue=1000 and food cost=300.

All fixture rows, temporary role changes, contact updates and their audit events rolled back. Before/after fingerprints matched for every public table.

### Existing application tests — passed

- Vitest: **32 tests passed** (22 scoring, 9 presentation permissions, 1 routing).
- Scoring file SHA-256 before/after: `4b8d20c7ba99598ee3a3464bb26ca407009044c8256ab7e789bcab73bfc32817`. Criteria, weights, formulas and V1.0 remained byte-for-byte unchanged.
- Signed-in browser: organization registration → partial assessment save → reload/resume of profile, financial inputs and answers → all 70 criteria completed → persisted score and dashboard readback. Score=100, coverage=100, food-cost KPI=30. No page errors; screenshot inspected.
- Temporary browser organization and assessment were explicitly cleaned up. Genuine append-only test activity audit events were retained, not deleted.
- Application build diagnostics reported **build OK**.

## Data preservation

Before migration, there were no organization, assessment, financial, answer, recommendation, document or CRM rows. Existing profiles, roles, V1.0 metadata and audit records were preserved. Pre/post migration fingerprints matched, ignoring only the newly added null work-email column. Live database fixtures rolled back with identical content fingerprints. Browser activity created new audit events and temporary test-account records; these are additions, not alterations to original history.

## Remaining risks and limits

- No permanent verified Super Admin is configured; database authorization was verified using a rollback-only temporary administrator.
- Team work email is empty until deliberately supplied; personal login emails are intentionally not used as a fallback.
- Existing orphan/mismatched consulting projects remain restricted rather than automatically reassigned; no data was rewritten.
- SECURITY DEFINER functions rely on a trusted schema owner and continued review of future privileged functions. Never expose unrestricted recommendation writes through a public RPC.
- Benchmark provenance/consent enforcement, live file operations, mailbox/OAuth completion, rate/abuse controls, backup recovery and external penetration testing remain outside this phase. These results are not a claim of complete production security.
- No payment, Quick Score, PDF or new AI feature work was performed.

Stop here for review before any next phase.