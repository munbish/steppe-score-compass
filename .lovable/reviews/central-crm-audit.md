# FOOD BIZ SCORE MONGOLIA — Central CRM audit and migration proposal

**Audit date:** 2026-12-06. **Company:** North Star Magic LLC. **Requested Google administrator:** northstarmgl@gmail.com. **Operational timezone:** Asia/Ulaanbaatar. **Currency:** MNT.

## 1. Executive summary

The existing application can be extended; it should not be rebuilt. The live database has **28 public tables**, all with RLS enabled, and already contains organization management, versioned Professional/Express/Quick Score assessments, QPay payments, private Quick Score PDFs and consent-based CRM leads.

The central Google CRM is **not implemented**. No accessible Google Drive or Google Sheets App connection was returned by the connection tools. No outbox, Google sync logs, customer identity resolution, import ledger or customer activity model exists in the inspected schema. No Google folders, spreadsheet or exports were created during this audit.

**Important findings:**

- All **8 consented completed Quick Score assessments with contact information** have corresponding CRM leads. This is assessment-level capture, not a deduplicated customer master.
- Payments contain **4 QPay PAID/provider-PAID rows totaling 32,000 MNT**, plus **3 mock PAID rows totaling 24,000 MNT**. Central revenue must exclude mock rows. These are stored provider-confirmation records; no new bank payment or provider recheck was performed in this audit.
- **One QPay-paid report has no stored PDF path.** The report inventory contains one `generating` row; current recovery only selects `pending` or `failed` rows. Review the interrupted generation before resetting or spending AI credits.
- The role table currently contains **5 business_owner role rows and no super_admin or consultant rows**. Existing protected administration cannot be used by those accounts without an authorized role assignment. No role was changed.
- The master brief's proposed lifecycle places payment before assessment. The current Quick Score deliberately completes questions, phone verification and consent **before payment**. Central CRM must reflect actual events without changing that journey.

This is a read-only schema/source/data-reconciliation audit, not certification of a working Google integration or a fresh end-to-end purchase.

## 2. Current inventory and reuse mapping

| Existing table | Purpose and reuse |
|---|---|
| `profiles` | Registered user contact preferences; reuse for signed-in people, not as the sole customer master because public Quick Score is account-optional. |
| `user_roles` | Protected role assignments, separate from profiles; retain. |
| `organizations` | Canonical business entities; reuse for BUSINESS_MASTER. |
| `organization_members` | User/business membership and ownership; reuse for authorized links, not an assumption that each staff member is a customer. |
| `assessments` | Professional assessments with organization and scoring-version links; reuse in ASSESSMENT_LOG. |
| `assessment_answers` | Original Professional criterion scores/notes; preserve in the primary database. |
| `business_profiles` | Assessment-specific business information snapshots; reuse as evidence, not a duplicate business master. |
| `financial_records` | Assessment-specific financial inputs; retain and export only necessary aggregates. |
| `score_results` | Stored Professional overall score, coverage, categories and KPIs; reuse without rescoring history. |
| `scoring_versions` | Version metadata; retain restricted access. |
| `recommendations` | Protected Professional recommendation records; reuse where records exist. |
| `benchmark_data` | Verified/anonymized benchmark inputs; separate from customer CRM. |
| `uploaded_documents` | Organization document metadata; reuse for relevant attachments. Not a generated Professional PDF registry. |
| `crm_leads` | Existing lead contacts, stage, assignment, quotations, next actions and follow-up; extend instead of replacing. |
| `consulting_projects` | Lead-linked/organization-linked consulting engagements and amounts; reuse, but a boolean `paid` is not QPay verification evidence. |
| `orders` | Commercial order, service, amount, currency, status and Quick Score linkage; retain historical eBarimt columns without restarting issuance. |
| `payments` | Provider references/status, invoice payload, expiry and paid timestamps; reuse for PAYMENT_LOG. Do not export QR payloads or payment secrets. |
| `audit_logs` | Trusted security/commercial audit events; retain. Not a customer conversation/activity log. |
| `quick_assessments` | Public 15-question Quick Score and historical 30-question Express, including contact consent, version, resume credential hashes and verified phone; reuse while keeping versions distinct. |
| `quick_assessment_answers` | Version-bound original Quick/Express answers; preserve. |
| `quick_score_results` | Stored versioned scores/maturity/category results; reuse, never recompute historical results during import. |
| `quick_scoring_categories` | Versioned categories/weights; preserve sealed methodology. |
| `quick_scoring_criteria` | Approved versioned questions/answer guidance; preserve. |
| `quick_report_records` | Quick/Express report reservation, saved AI wording, PDF path, attempts and status; reuse as Quick report registry source. |
| `quick_product_settings` | Current price/currency/weights/recipient settings; reuse non-sensitive configuration where relevant. |
| `quick_email_logs` | Report-email delivery/idempotency ledger; exists but currently empty. |
| `quick_public_rate_limits` | Internal public-access abuse controls; never export. |
| `quick_report_recovery_controls` | Internal recovery lease/defer/pause state; retain, not customer CRM data. |

### Read-only record counts

| Entity | Count |
|---|---:|
| Registered profiles / organizations / memberships | 5 / 4 / 4 |
| Professional assessments / answers / results | 1 / 0 / 1 |
| Quick/Express assessments / answers / score results | 46 / 373 / 10 |
| Report records / generated with stored paths | 9 / 6 |
| Orders / payment rows | 8 / 7 |
| CRM leads / consulting projects | 8 / 0 |
| Uploaded documents / Quick email logs | 0 / 0 |
| Audit log records | 164 |

Quick/Express records include 2 completed historical Universal 1.1 assessments, 7 paid completed public assessments, 1 unpaid completed public assessment and 36 public drafts/in-progress assessments. **44 of 46** Quick/Express rows have neither a user nor an organization link. Do not fabricate those associations.

CRM contains **2 repeated normalized-email groups** and **1 repeated digit-normalized-phone group**. These are matching candidates, not proof of duplicate people: one person may legitimately submit multiple assessments. Preserve every lead and assessment while proposing a reviewed canonical customer link.

## 3. Existing relationships

```text
auth account -> profiles -> organization_members -> organizations
organizations -> Professional assessments -> answers / financial records /
                 business snapshots / stored scores / recommendations
organizations -> historical Express assessments (quick_* versioned family)
public Quick Score -> answers -> stored score -> order -> payment
public Quick Score -> report records -> private quick-reports storage
consented completed Quick Score -> crm_leads (same assessment UUID)
crm_leads -> consulting_projects
```

The Quick Score-to-lead relation currently relies on equal UUIDs in code, not an explicit foreign key. A durable mapping must make that relationship explicit without changing old IDs. Orders link directly to Quick assessments but lack a dedicated Professional assessment foreign key. Existing organization and assessment foreign keys protect tenant consistency; do not replace them with spreadsheet row positions.

## 4. Worksheet source mapping and gaps

| Requested worksheet | Reuse and missing pieces |
|---|---|
| CUSTOMER_MASTER | Join profiles, consented Quick contacts and leads through a reviewed customer identity map. Missing canonical guest customer ID, registration/source metadata, data-quality status and source linkage. Derive totals, do not store contradictory copies. |
| BUSINESS_MASTER | Organizations plus approved customer/business relationship; extend organizations for registration number, industry and stable company metadata only where needed. Do not treat assessment snapshots as current master records. |
| ASSESSMENT_LOG | Union Professional and Quick/Express assessments/results with product-qualified IDs and original methodology version. Include historical 30-question Express as its own type rather than classifying it as 15-question Quick Score. |
| PAYMENT_LOG | Payments joined through orders to assessment/business/customer. Filter revenue to real provider-confirmed QPay transactions. Method and paid timestamps exist partly; professional linkage and clearer verification evidence may need additive fields. |
| CRM_PIPELINE | Existing leads and projects; missing priority, lead source, durable customer link, sales notes, last contact and complete stage history. Preserve assignment, quotation and follow-up edits. |
| ACTIVITY_LOG | New customer communication/activity concept; audit_logs is not a substitute. |
| REPORT_REGISTRY | Reuse quick_report_records; add Drive reference metadata. No equivalent generated Professional PDF registry was found. Preserve private application delivery; never store an expiring download URL as the canonical report URL. |
| DASHBOARD | New timezone-aware projections from customer links, assessments and verified payments. Current Quick admin metrics are not sufficient central financial reporting. |
| SYNC_LOG | New persistent Google delivery ledger/outbox references; no equivalent found. |
| IMPORT_HISTORY | New source/import-run lineage and reviewed reconciliation summary; no equivalent found. |
| DATA_QUALITY_CHECK | New reviewable identity/relationship/reference issues; never silently merge or discard records. |
| CONFIG | Non-sensitive Google resource IDs, timezone, status and last success; credentials stay server-only. |

## 5. Authentication, RLS and security review

- RLS is enabled on all 28 public tables. No duplicate permissive policies for the same exact table/command/role list were returned. This aggregate check does not prove every policy is correct.
- Roles are separate in `user_roles`. Signup creates a profile and the fixed business_owner role through a trusted trigger; it does not derive elevated rights from user metadata.
- Private server functions use bearer-token middleware and caller-scoped clients. Browser permission helpers only shape presentation. The main server-function boundary also has CSRF protection.
- Professional tenant access uses accessible/editable organization functions. Answer/child/identity triggers enforce parent organization consistency. Quick definitions and completed records have guard triggers and atomic save/completion functions.
- CRM currently allows Super Admin and scoped Consultant access, including consultants viewing unassigned organization-less leads. This is existing behavior, **not central admin-only access**. Add a distinct admin-only central surface without broadening consultants or silently altering their current access.
- Profiles are readable by self or Super Admin. Team contact disclosure uses the minimal authorized organization-contact function. Do not widen profiles SELECT to create customer search.
- Public Quick Score uses possession of a verified resume token; hashed tokens and expiration remain internal. Do not export raw/hash resume credentials, verification tickets, invoice payloads, raw audit detail or unnecessary personal fields.
- `organization-documents` and `quick-reports` buckets are private. Organization keys are tenant-prefixed; Quick customer downloads use authorized expiring signed URLs. Drive copies need independently restricted permissions; a Drive URL alone does not confer the application's authorization rules.
- Effective anonymous SELECT privileges exist on the two public definition tables and on quick_email_logs, quick_product_settings and quick_public_rate_limits. The last three have no applicable anonymous-read policy, so RLS blocks anonymous rows. This is a least-privilege cleanup candidate, not evidence of a data leak. The effective privilege check is more reliable here than information_schema role grants, which returned no anon entries.
- Browser Super Admin policies can mutate orders/payments. Current operations are role-protected, but stored PAID flags alone must not be treated as cryptographic payment proof. Central exports should use provider, provider_status and the trusted verification path, with explicit verification provenance added if required.
- Customer consent currently gates Quick contact capture. Registration/assessment consent is not automatically permission for every marketing use or unrestricted Drive sharing. Central exports should use a minimized, purpose-limited allowlist and restricted administrators.

No policy, role, privilege or production record was changed by this audit. A full fresh penetration test and authenticated central-admin journey remain pending.

## 6. Payment, report and reliability gaps

1. **Verified revenue separation:** quick_admin_metrics sums PAID orders without excluding mock payments. The current dataset would report 56,000 MNT instead of the 32,000 MNT stored QPay-confirmed total. Build the new financial projection from distinct verified payment/order identities; do not count quotations or consulting `paid` booleans as bank receipts.
2. **OPEN status mismatch:** the Verify.MN adapter returns OPEN for an unpaid invoice, while record_quick_payment_verification accepts PENDING/FAILED/EXPIRED/CANCELLED/REFUNDED in its non-verified branch. Map OPEN to PENDING at the authorized boundary before relying on payment-state events. This is a source-level mismatch, not a newly executed real-payment test.
3. **Expired invoice replacement:** an existing replacement RPC is present, but createQuickInvoiceForAssessment returns early whenever a payment ID exists. The replacement path needs end-to-end wiring and same-order/provider idempotency review before claiming expiry recovery works.
4. **Callback timing and failure visibility:** the unsigned callback correctly rechecks the provider, but its provider request can take 15 seconds, exceeding the brief's 3-second acknowledgement target. It also catches all failures and does not check the RPC error before returning success. A durable verified reconciliation path should acknowledge quickly and retain retryable failures without trusting callback status/amount.
5. **Interrupted PDF:** one real-QPay report lacks a path, and current recovery excludes generating rows. Inspect saved AI output/error state before authorizing a safe reset; do not automatically repeat uncertain AI inference.
6. **Recovery is not Google synchronization:** one hourly paid-report-recovery workflow is registered in source. It processes one eligible missing report, excludes mock payments, uses a database lease and pauses uncertain/credit failures. It sends no email and performs no Drive/Sheets calls. Its published activation and real recovery run were not verified here.
7. **Email delivery:** authentication email infrastructure exists, but the inspected report generator uploads the PDF and saves metadata without sending a report email. quick_email_logs has zero records. Implement and verify secure report-link delivery separately; do not claim attachment delivery.
8. **Professional reports:** existing Professional report pages render saved results. The schema has no generated Professional PDF/Drive archive equivalent to quick_report_records. Add only the missing artifact metadata/renderer after approval; keep scores and methodology unchanged.
9. **CRM event reliability:** contact saving runs after completion with duplicate-ignore semantics and currently covers 8/8 contacts. It is not transactionally enqueued with completion, does not update existing lead contacts, and creates separate leads per assessment. Outbox capture and reviewed identity linking are needed for continuous consolidation without overwriting staff edits.

## 7. Proposed incremental migration plan — not applied

**Approval gate:** approve this mapping and scope before schema changes, Google resource creation, historical export/import or record updates. Preview and live share one database. Export relevant records and record baseline counts before each additive migration. Keep old columns and all historical IDs/versions.

### A. Access, consent and identity foundation

- Establish an explicitly authorized Super Admin account without self-escalation or hardcoded credentials.
- Reuse profiles for registered users and organizations for businesses. Add a canonical customer concept only for genuinely distinct CRM identity, especially guests; use nullable profile/lead links rather than duplicating account records.
- Add source identity links for Quick assessments, profiles and existing leads, including provenance and reviewed matching status. A contact match alone must not automatically merge customers or businesses.
- Add only missing stable business/customer fields to their owning entities. Keep one-to-many customer/business and source associations separate. Preserve consultant and tenant access; central administration is Super Admin-only.

### B. CRM history and reports

- Extend crm_leads with missing sales metadata and canonical customer/source links; keep stage, project_owner, quotation_amount, next_action and follow_up_date in place.
- Add customer activities and pipeline transition history because they are separate one-to-many concepts. Automated transitions record actual events without overwriting manual sales fields.
- Extend Quick report metadata with Drive file references and archive timestamps; add Professional artifact metadata only where no equivalent exists. Confidential files remain private.

### C. Durable integration infrastructure

- Add integration_outbox with stable event/entity IDs, minimal payload or record references, ordering/version, attempts, lease, next attempt, failure and processing timestamps.
- Add Google delivery logs and persistent entity-to-resource/row mapping, plus non-sensitive integration configuration. Keep import and data-quality review concepts separate from delivery logs.
- Create trusted outbox triggers for approved customer/business/assessment/payment/CRM/report changes. Enqueue in the same transaction as the source change; do not depend on a page being open.
- Every new public table needs explicit GRANTs, enabled RLS, role-scoped policies and indexes. No role fields on profiles, no broad anonymous or consultant grants and no experimental destructive migrations.

### D. Google authorization and resource creation

- Use builder/workspace App connections for Drive and Sheets under the designated Google account. Verify account identity and granted capability before creating resources; do not request its password.
- Create the specified eight folders and twelve-worksheet FOOD_BIZ_SCORE_CENTRAL_CRM workbook. Store exact resource IDs and validate restricted sharing; do not assume folder names uniquely identify resources.
- Make database-owned columns read-only operational projections. If manual sales edits in Sheets are supported, define an explicit authenticated writeback/import path for an allowlisted set of fields, with review/conflict handling; otherwise manual sales edits belong in the app. Sheets must not become an untracked second source of truth.

### E. Delivery, backfill and import

- Use durable App Workflows for event delivery and recovery with idempotent resource mappings, entity ordering, leases and quota-aware batching. Keep server reads/writes/calls in durable steps.
- This app runs TanStack Start on Cloudflare/workerd: implement authenticated server functions and verified public webhook routes, **not Deno Edge Functions**. Reuse SDK workflow plumbing and the existing QPay/phone boundaries.
- A database webhook or approved server event should start delivery from the outbox; a scheduled recovery drains deferred events. No high-frequency page polling or one Sheets API call per field. Honor Retry-After and back off temporary failures; retain configuration/permission failures for review.
- Snapshot inventory, normalize into staging, produce a dry-run match/review report, back up, import only approved rows and validate relationships/counts. No historical Excel/CSV/Google source files beyond the uploaded master brief were inspected; their inventory remains pending.
- Export only needed contact/business/assessment/verified-payment/report metadata, never credentials or payment payloads. Keep original answers in the primary database and leave historical scores untouched.

### F. Admin screens, analytics and acceptance

- Extend existing navigation with protected overview, customer/business detail, assessment/payment lists, pipeline/activity history, Google settings, sync health, import review and Excel export.
- Calculate dates and financial periods in Asia/Ulaanbaatar. Distinguish registered customers from guest contacts, drafts from completions and verified QPay revenue from mock/test rows.
- Verify Google OAuth/resource creation, restricted permissions, every source event, reordered/duplicate/concurrent events, outages, retry/recovery, staff-field preservation, denied access, reviewed imports and Excel formatting.
- Compare source and projection counts using documented eligibility filters, not raw totals; never mark the integration complete until acceptance tests pass.

## 8. Risks and remaining prerequisites

| Risk/prerequisite | Resolution before implementation/release |
|---|---|
| Shared production database | Back up first; additive-only migrations and owner-approved record changes. |
| No central admin role currently recorded | Confirm the authorized account and assign through a trusted process, never via browser role storage. |
| Drive/Sheets authorization unavailable | Complete secure connector setup and verify designated account access after audit approval. |
| Guest identity and duplicate candidates | Review canonical linking; retain originals and history. |
| Manual Sheets edits versus DB authority | Choose controlled writeback or app-only editing before enabling sheet-based sales operations. |
| Real-payment/PDF gap | Review missing report and provider evidence; test with a real customer SMS and bank payment without fabricating success. |
| Public Drive links | Restricted folders/files plus app-authorized delivery; never default customer reports to public sharing. |
| Quotas and near-real-time expectation | Batch event deliveries; allow explicit lag during outages/quotas and expose backlog age. |
| Sensitive source exports | Consent-purpose review and minimized fields; do not export secrets/resume credentials. |
| Incomplete historical source inventory | Supply actual authorized Excel/CSV/Sheets sources before any import. |

**Audit outcome:** reuse the existing application and assessment/payment/CRM models, add only missing identity/history/integration concepts, and implement in gated increments. No central CRM schema or Google integration was changed or claimed complete.