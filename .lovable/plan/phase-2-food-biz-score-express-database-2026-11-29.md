# Phase 2 — FOOD BIZ SCORE EXPRESS database

## Inspection findings
- The live database has the existing Professional Assessment system and reusable `profiles`, `organizations`, `organization_members`, and separate `user_roles` relationships. No `quick_*` tables exist.
- Existing organization helpers distinguish owner membership, Staff membership, assigned Consultants, and Super Admins. Reuse their organization boundaries without modifying their definitions or existing policies.
- The available original MVP specification describes 70 Professional criteria, not the approved 30 Express questions. The new upload lists category weights/counts but does not include those questions or their approved explanations.
- No schema, scoring code, or historical records have been changed during this inspection.

## Scope and prerequisite
Implement Phase 2 only after this plan is confirmed. Obtain the approved 30 Mongolian questions before applying the definition seed; do not invent questions or adapt Professional criteria.

Preserve all Professional tables, its 70 criteria, scoring engine, methodology, and records. No QPay, report generation, AI, new frontend workflow, CRM, or benchmark work. Express costs 8,000 MNT; no payment entitlement is granted in this phase. Guest assessments remain disabled.

## Add six isolated tables
All tables receive UUID primary keys, timestamps, explicit grants, RLS, and suitable indexes. Reuse existing identities and organizations; do not create duplicate profiles or organizations.

| Table | Data and relationships |
|---|---|
| `quick_scoring_categories` | Versioned category code, Mongolian/English names, Mongolian description, weight, display order and active flag; unique version/code and version/order. |
| `quick_scoring_criteria` | Versioned criterion code, category FK, exact approved question, explanation, scoring guidance, display order and active flag; unique version/code and category/order. |
| `quick_assessments` | Profile-linked user UUID, organization FK, business snapshot fields, scoring version, status, current question and lifecycle timestamps. |
| `quick_assessment_answers` | Assessment and criterion FKs, integer answer score 0–4, answered timestamp; unique assessment/criterion. |
| `quick_score_results` | One result per assessment, numeric total score, maturity level, category JSON, calculation version and timestamp. |
| `quick_report_records` | One reserved report record per assessment/report version, profile-linked user UUID, status, nullable storage path and generation timestamp. New records are locked with no path. |

The Express version identifier is independent of Professional `scoring_versions`. Enforce matching category/criterion/assessment versions through keys or validation triggers. Published definitions are append-only so later changes cannot rewrite historical scoring.

## Seed approved methodology
Use an idempotent, transactional seed with exact approved text and stable codes. Reapplication must not silently overwrite a published version.

| Category | Weight | Criteria |
|---|---:|---:|
| Legal & Food Safety | 15 | 4 |
| Product & Menu Management | 15 | 4 |
| Operations Management | 15 | 4 |
| Finance & Profitability | 15 | 4 |
| Sales & Marketing | 10 | 4 |
| Customer Experience | 10 | 4 |
| Human Resources | 10 | 3 |
| Management & Technology | 10 | 3 |

Total: eight categories, 30 criteria, 100 points. Include all five approved Mongolian score labels from the uploaded brief.

## Permissions and immutability
- Business Owners create assessments only for organizations where they hold owner membership; user identity comes from the authenticated caller.
- Staff read/edit only assessments in organizations with explicit Staff membership. Staff do not create assessments, change ownership, reopen completed assessments, or manage definitions.
- Consultants read/edit only assigned client organizations; Super Admins receive explicitly authorized administrative access.
- No anonymous access to any new table or scoring configuration. Signed-in authorized product roles may read Express definitions; clients cannot write them.
- Answers inherit access from their parent assessment. Lock the parent row while saving/completing to prevent concurrent edits after completion.
- Completed and cancelled records cannot be modified through ordinary writes. Do not add an administrative reopening workflow in Phase 2; completed records remain immutable for all ordinary callers.
- Score results and report records are client read-only; only verified database operations write them. Do not generate reports, unlock entitlements, populate storage paths, or expose paid report content.
- Check identity/version changes, criterion version alignment, lifecycle transitions and completion timestamps through validation triggers where appropriate.

## Technical migration sequence
1. Capture existing Professional row counts/content fingerprints and scoring-file hash before applying changes.
2. Apply additive schema, grants, RLS, indexes and integrity guards using the managed migration tool.
3. Seed the exact approved version and create authenticated atomic save/completion functions. Every security-definer function has a fixed search path, verifies the caller, and revokes default public/anonymous execution.
4. Save partial answers without inventing scores for missing answers. Completion requires all 30 distinct answers from the assessment version; it atomically saves answers, computes results and locks the assessment/report reservation.
5. Read the live database back after each migration to confirm the expected objects and definitions exist.

## Calculation and tests
Calculate category percentages as `SUM(score)/(criterion_count*4)*100` and weighted total as `SUM(category_percentage*weight/100)` using PostgreSQL numeric precision, without display rounding.

Maturity boundaries: 0–20 STARTER; >20–40 BASIC; >40–60 DEVELOPING; >60–80 ESTABLISHED; >80–100 ADVANCED.

Add and execute automated tests for all 15 requested checks, including exact category distribution, weight total, score bounds, duplicate answers, ownership, tenant isolation, each role, completed immutability and protected results. Also test version mismatch, missing-answer completion rejection, configuration/report write denial, anonymous denial, lifecycle identity protection, and maturity boundaries immediately above each threshold.

Use rollback-safe live database fixtures and confirm records/roles are unchanged afterward. Run the existing 32 regression tests and compare Professional data fingerprints and the 70-criterion scoring-file hash before/after. Do not claim Express UI verification because no Express frontend is being added.

## Delivery and stop
Deliver a Phase 2 report covering applied tables/columns/relationships, policies, indexes/constraints, seeded definitions, migration readback, test results, Professional preservation checks and remaining issues. Stop after Phase 2 and await Phase 3 approval.