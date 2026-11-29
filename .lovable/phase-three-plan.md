# Phase 3 — Express scoring and interface

## Inspected foundation
- `quick_scoring_categories`: version, category code, exact Mongolian name, weight, expected count, order and active flag.
- `quick_scoring_criteria`: UUID, version, Q01–Q30 code, category UUID, exact question/explanation, guidance and order.
- `quick_assessments`: owner and organization UUIDs, business type/name, version, status, current question, start/completion timestamps and optional business details.
- `quick_assessment_answers`: assessment/criterion/version identity, integer answer and timestamps; one row per assessment/criterion.
- `quick_score_results`: unique assessment, decimal total, maturity, JSON category breakdown and calculation version.
- `quick_report_records`: locked reservations only; no report paths or entitlement delivery.
- `save_quick_assessment(jsonb)`: authenticated organization authorization, owner/admin creation, authorized Staff/assigned Consultant resume, official criterion validation, parent row locking, transactional final scoring and immutable completion.
- `quick_authorized_org_ids`, `quick_assert_version`, `quick_maturity_level` and guard triggers enforce tenant/version integrity. Direct authenticated result/configuration writes are denied.

## Implementation
1. Reuse the existing atomic scoring RPC; wrap reads and saves in authenticated server functions with strict input validation. Never accept scores/weights from the frontend.
2. Read exact definitions from the database, including an existing assessment's original version.
3. Add Mongolian introduction/business selection, eight category screens with five unselected choices, progress, save/resume, review and explicit confirmation.
4. Read back stored results into an eight-category dashboard with actual strengths/lowest-score priorities and a neutral future-report notice.
5. Add separate Express history and product entry points to the dashboard without changing Professional routes, questions or calculations.
6. Run live rollback-only scoring/security tests, regression tests, signed-in completion/resume and mobile verification; deliver a detailed report.

## Database changes
No feature schema or RPC changes were needed: all required storage, scoring, locking and permissions already existed. Migration 0016 removes only the newly created browser-verification fixtures, temporarily disabling and restoring four application completion-lock triggers atomically. It leaves the permanent schema, functions and permissions unchanged.

## Out of scope
QPay, payment/report entitlement, PDF, AI recommendations and all later phases.