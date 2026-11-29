# Production readiness — Sprint 1

## Implemented
- Existing email registration/login/logout and verification retained; email/password confirmed enabled, confirmation remains required.
- Mounted the existing session provider and notifications (previously unused), so signed-in menus and save confirmations reflect real state.
- Profile management and current-password-protected signed-in password changes; invalid recovery links rejected.
- Four roles: Super Admin, Consultant, Business Owner, Staff. Staff can save assessments and financial inputs in member organizations, not manage organizations or documents.
- Consultants are assignment-scoped even when they also have owner memberships. Owners need membership; creator identity alone no longer bypasses access.
- Server-validated administration: roles, memberships and consultant assignments. Database role checks and RLS remain authoritative.
- Private organization document storage; organization-prefixed keys and matching metadata checks.
- Atomic assessment saves with server-computed results and an immutable V1.0 link; 70 criteria and weights unchanged. Missing values remain null and coverage remains separate.
- A zero-rated safety criterion is separately flagged as an unimplemented safeguard; no score or category weighting changed.
- Saved profile, finance and answer restoration; real answer readback on dashboard and report pages.
- Organization-scoped orders/payments schema, no payment processor or checkout connected.
- Immutable audit trail for profiles, roles, memberships, organizations, assessments, documents and commercial records; no caller-written audit events.

## Executed checks (2026-11-29 UTC)
- `bunx vitest run src/test/permissions.test.ts src/test/scoring.test.ts src/test/app-routing.test.tsx`: 32 passed.
- Signed-in owner UI: organization registration, partial save, reload/resume including profile and finance, profile update/reload, dashboard result readback.
- Live owner RLS: cross-organization reads denied for assessments, answers, finances, profiles, score results, recommendations, documents, orders/payments; foreign assessment writes denied; scoring-version rows withheld.
- Live Staff: own assessment writes and computed result readback passed; foreign reads/writes denied, versions withheld, organization registration not offered.
- Live Consultant: assigned organization visible/writable, unassigned member organizations withheld; V1.0 visible.
- Live Super Admin: all test organizations and V1.0 visible, assessment saves passed, administration screen loaded.
- Role and membership add/remove through UI; membership survived reload. Logout and protected-page reentry checks passed. Browser Back after a replaced initial entry returned about:blank (not protected content).
- All tested non-admin accounts could not self-promote; direct caller-supplied score insert denied for every role.
- Complete all-five assessment saved and read as score=100, coverage=100, foodCost=30% for revenue=1000/foodCost=300.
- Signed-out access to seven protected pages redirects to auth; private reads and assessment RPC denied. Invalid recovery URL rejected.
- Dashboard screenshots inspected at 1008×646 and 390×844, no horizontal overflow, phone menu opens.

Live scripts kept under src/test: readiness.browser.py, public-access.browser.py, admin-actions.browser.py. They require a temporary signed-in test account and explicitly prepared role/organization fixtures through privileged Lovable tools. They are not part of Vitest. Roles were changed between runs; security was tested against real database policies, not mocked client role values.

## Remaining production blockers / unverified items
- No permanent Super Admin account exists yet. Munbish must register and confirm the previously supplied email before an authorized bootstrap grant; temporary test admin is removed automatically.
- Actual email delivery, confirmation-link completion, password-recovery success and signed-in password-change success were NOT exercised with a mailbox/password. Invalid recovery rejection and hosted confirmation setting were checked.
- Google/Lovable OAuth completion NOT tested. Existing providers are retained; provider configuration needs hosted verification before launch.
- Storage bucket and policies applied, but file upload/download/delete and cross-organization file access need live storage tests. No document-management screen yet.
- Orders/payments have isolated records only: no ordering workflow, payment processor, reconciliation or financial operations.
- AI recommendations, full consulting CRM workflows, verified benchmarks and Mongolian PDF export remain unfinished from the original roadmap.
- Administration lists currently bounded to 100 users/organizations and 400 roles/memberships; pagination needed before larger deployments.
- Concurrent assessment saves are transactionally serialized but last-write-wins; revision conflict detection remains future work.
- Production monitoring, backup/restore drill, retention policy, rate/abuse controls and external penetration testing remain before launch.
- App is not published; no claim of full production readiness.
