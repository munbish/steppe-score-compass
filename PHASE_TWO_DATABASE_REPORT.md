# FOOD BIZ SCORE MONGOLIA — Phase 2 results

**Status:** Database implementation complete for FOOD BIZ SCORE EXPRESS / Universal Food Service Assessment Version 1.1. Phase 3 has not started.

**Product:** 30 questions, eight categories, 100 weighted points, five maturity levels, 8,000 MNT assessment price. The price is a product rule only; no checkout, invoice, payment verification or entitlement is implemented in this phase.

## 1. Preservation and scope

- All 18 pre-existing public tables retained their pre-change row counts and content fingerprints. No Professional Assessment schema, policy, historical record, scoring formula, or criterion was changed.
- The Professional scoring engine remained byte-for-byte identical: SHA-256 `4b8d20c7ba99598ee3a3464bb26ca407009044c8256ab7e789bcab73bfc32817`.
- Existing profiles, organizations, organization memberships, role checks, and organization authorization helpers were reused; no duplicate identity or organization model was introduced.
- No QPay, PDF generation, AI recommendations, new frontend assessment workflow, CRM changes, or benchmarking changes were implemented.
- No anonymous/guest assessment access was added.

## 2. Tables, columns and relationships

Every new table has a UUID primary key, `created_at` and `updated_at` timestamps, explicit role grants, and RLS enabled. UUIDs default to `gen_random_uuid()`; timestamps default to `now()`.

| Table | Columns beyond standard identity/timestamps | Relationships |
|---|---|---|
| `quick_scoring_categories` | `scoring_version`, `category_code`, `name_mn`, `name_en`, `description_mn`, `weight`, `expected_criteria`, `display_order`, `is_active` | Parent of version-matched criteria. |
| `quick_scoring_criteria` | `scoring_version`, `criterion_code`, `category_id`, `question_mn`, `explanation_mn`, `scoring_guidance`, `display_order`, `is_active` | Composite FK `(category_id, scoring_version)` to categories. `criterion_code` is the stable universal question ID Q01–Q30. |
| `quick_assessments` | `user_id`, `organization_id`, `business_type`, `business_name`, `employee_count`, `branch_count`, `years_in_operation`, `location`, `scoring_version`, `status`, `current_question`, `started_at`, `completed_at` | User references the existing profile; organization references the existing organization. Methodology readiness and version sealing are enforced by triggers. |
| `quick_assessment_answers` | `assessment_id`, `criterion_id`, `scoring_version`, `answer_score`, `answered_at` | Composite FKs to assessment/version and criterion/version. |
| `quick_score_results` | `assessment_id`, `total_score`, `maturity_level`, `category_scores`, `calculation_version`, `calculated_at` | Composite FK to assessment/version; one result per assessment. |
| `quick_report_records` | `assessment_id`, `user_id`, `report_status`, `report_storage_path`, `report_version`, `generated_at` | FKs to assessment and existing profile; trigger verifies report owner/version matches the assessment. |

Business details are assessment snapshots, not new organizations or profiles. Optional counts/location can remain null. Counts and operating years cannot be negative. Universal assessments support the twelve approved business types; the older Express version retains its original business-type compatibility.

## 3. Seeded categories and versions

The initial `express-1.0` category rows were retained after the owner supplied Universal Version 1.1. They are not Professional scoring definitions. The current default is **`universal-1.1`**, with exactly eight categories and 30 approved criteria. There are 16 category rows across the two distinct Express versions, not 16 categories in one framework.

| Universal category | Code | Weight | Questions |
|---|---|---:|---|
| Legal & Food Safety | `legal_safety` | 15 | Q01–Q04 |
| Product & Service Quality | `product_service` | 15 | Q05–Q08 |
| Operations & Process Management | `operations_process` | 15 | Q09–Q12 |
| Finance & Profitability | `finance` | 15 | Q13–Q16 |
| Sales & Marketing | `sales_marketing` | 10 | Q17–Q20 |
| Customer Experience & Satisfaction | `customer_experience` | 10 | Q21–Q24 |
| Human Resources & Organizational Culture | `hr_culture` | 10 | Q25–Q27 |
| Management, Technology & Growth Strategy | `management_growth` | 10 | Q28–Q30 |
| **Total** | | **100** | **30** |

All 30 `question_mn` values use the exact owner-supplied Mongolian question wording. Unrelated pasted article titles and standalone numbers were excluded. The complete question seed is version-controlled in migration `0012_universal_approved_questions_and_score_alias.sql`.

Supporting explanations were authored from the supplied category evaluation themes; they are not additional core questions. Each criterion stores the common five labels with a clear, universal explanation:

| Score | Label | Meaning |
|---:|---|---|
| 0 | Огт хэрэгжүүлдэггүй | Not implemented; no established records or evidence. |
| 1 | Эхлэл шат | Started, but inconsistent; responsibilities and records are incomplete. |
| 2 | Хөгжиж байгаа | Some regular implementation, but not consistent across operations. |
| 3 | Тогтсон системтэй | Defined instructions, responsibilities, regular records and monitoring. |
| 4 | Маш сайн | Consistent implementation and improvement based on actual evidence/results. |

## 4. RLS and privileges

All six new tables have authenticated SELECT policies. Organization data is scoped through `quick_authorized_org_ids()` and each child's authorized parent assessment. Configuration reads require an existing approved product role and are not public.

| Caller | Create assessment | Read/edit draft or in-progress assessment |
|---|---|---|
| Business Owner | Own organization with owner membership | Own organizations authorized by existing owner rules |
| Staff | No | Only explicit `member_role = 'staff'` membership in the organization |
| Consultant | No | Assigned client organizations only |
| Super Admin | Yes, authorized administrative creation | All organizations through the existing administrative authorization |
| Anonymous | No | No access |

- Authenticated clients have **SELECT only** on all six new tables. INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, and TRIGGER privileges are revoked.
- Clients save answers/progress and complete assessments through authenticated `save_quick_assessment(jsonb)`, never by directly writing tables.
- Configuration, calculated results and report reservations have no client write policies or grants.
- `service_role` has trusted table access; it is not exposed to the browser.
- Consultant assignment remains authoritative even when a Consultant also holds Business Owner membership.
- No anonymous table access or new function execution is permitted.
- Security-definer functions have fixed `search_path = public`. Default PUBLIC/anonymous execution is revoked. Internal methodology validation is not exposed to authenticated callers.

### Functions and guards

- `save_quick_assessment`: verifies caller/organization/creator rights, validates answers, locks existing assessments, merges partial answers, preserves omitted progress, computes completion results, and reserves a locked report atomically.
- `quick_authorized_org_ids`: reuses existing managed-organization boundaries and adds explicit Staff membership.
- `quick_assert_version`: requires the exact eight categories, weights, question counts, Q01–Q30 identifiers and their category ranges before a universal assessment can be used.
- `quick_maturity_level`: deterministic numeric classification.
- Configuration guard: append-only definitions, no changed definitions under an existing version, and no new definitions once assessments seal that version; matching idempotent seed attempts remain safe.
- Assessment guard: immutable identity, server-maintained updates, valid lifecycle and immutable completed/cancelled records.
- Child guard: locks the parent assessment, blocks writes after completion/cancellation, preserves child identity and verifies report ownership/version.

## 5. Indexes and integrity constraints

### Unique constraints
- Categories: version/category code; version/display order; ID/version.
- Criteria: version/criterion code; version/display order; ID/version.
- Assessments: ID/version.
- Answers: assessment/criterion — duplicate answers are rejected.
- Results: assessment — exactly one result per completed assessment.
- Reports: assessment/report version.

### Supporting indexes
- Criteria `(category_id, scoring_version)`.
- Assessments `(organization_id, created_at DESC)`, `(user_id, created_at DESC)`, and `(scoring_version)`.
- Answers `(assessment_id, scoring_version)` and `(criterion_id, scoring_version)`.
- Results `(assessment_id, calculation_version)`.
- Reports `(user_id, created_at DESC)`.
- Primary/unique indexes cover the remaining parent and membership references. Both new foreign-key index warnings from the first migration were resolved in `0010` without changing access rules.

### Validation
- Integer answers 0–4; mismatched criterion/assessment versions fail composite FKs.
- Category weight 1–100; exactly 100 total and the approved distribution are required by methodology validation.
- Category order 1–8; criterion/question position 1–30; active methodology required.
- Assessment statuses: draft, in_progress, completed, cancelled; completion timestamp exists exactly for completed status.
- Completion requires all 30 distinct answers. Missing answers are not assigned a fabricated zero/result.
- Completed/cancelled assessments and their answers/results cannot be edited or deleted through ordinary workflows, including ordinary Super Admin writes. No reopening workflow was added.
- Report status definitions include locked/pending/generated/failed, but the Phase 2 constraint permits only **locked**, with null storage path and null generation timestamp. No paid-report entitlement is created.

## 6. Trusted scoring

Category percentage = sum of answers / (category criterion count × 4) × 100.

Total = sum of category percentage × category weight / 100.

PostgreSQL numeric arithmetic preserves decimal precision; no display rounding is stored. Category JSON includes percent, weight, weighted score and criterion count. Business type does not enter the calculation or alter the questions/weights.

Maturity uses continuous intervals so fractional values are not left unclassified: 0–20 STARTER; >20–40 BASIC; >40–60 DEVELOPING; >60–80 ESTABLISHED; >80–100 ADVANCED. This preserves the approved Phase 2 decimal boundary semantics; integer display ranges correspond to 21–40, 41–60, 61–80 and 81–100.

## 7. Applied migrations and verification

| Migration | Result |
|---|---|
| `0009_express_database_foundation.sql` | Applied; six tables, initial category version, RLS, grants, atomic scoring and guards. |
| `0010_express_integrity_and_fk_indexes.sql` | Applied; exact version validation, safe idempotence, child identity and FK indexes. |
| `0011_universal_express_version_one_one.sql` | Applied; Universal 1.1 categories, twelve business types, stable question-ID validation and default version. |
| `0012_universal_approved_questions_and_score_alias.sql` | Applied; exact Q01–Q30 seed and corrected SQL alias ambiguity identified by live completion tests. |
| `0013_universal_express_live_verification.sql` | Applied; core role/security/scoring tests, with all fixtures rolled back. |
| `0014_universal_child_tenant_verification.sql` | Applied; all child-table tenant tests, with all fixtures rolled back. |
| `0015_universal_progress_persistence.sql` | Applied; progress persistence fix and save/resume/atomicity tests, with all fixtures rolled back. |

The live database was read back after application. Generated database types were refreshed by the managed migration tool. Failed test/migration attempts rolled back; none left an additional migration or fixture behind.

## 8. Automated test results

### Live privileged database tests — passed
- Exactly eight Universal categories, 30 approved criteria, weight total 100 and distribution 4/4/4/4/4/4/3/3.
- Stable Q01–Q30/category alignment; version-readiness validation.
- All five scores 0, 1, 2, 3, 4 saved and read back; −1, 5 and fractional answers rejected.
- Duplicate answer prevention, creator forgery denial, immutable identity and cross-version FK protection.
- Owner/Staff/Consultant/Super Admin authorization, cross-organization reads/writes and explicit Staff membership.
- No direct client result/configuration/report writes or anonymous access.
- Completed assessment/answer/result immutability, cancelled immutability and locked reports with no path.
- All fours = **100**; all zeros = **0**; mixed category fixture = **57.5**.
- Fractional result = approximately **0.83333333333333333330**, without display rounding.
- All ten maturity boundary test inputs passed, including immediately above 20, 40, 60 and 80.
- All twelve business types completed the same question set with identical **57.5** total and category JSON.
- Matching seed reapplication did not rewrite definitions.
- Twelve additional child-table read/isolation checks across four roles and three tables passed; one additional Consultant multi-role assignment bypass test passed.
- Progress/autosave preserves saved question 9 and previous answers; null clears an answer; failed incomplete completion rolls back answer changes; completion records question 30 and score 100.
- Every live suite compared all public-table row counts/content fingerprints before/after rollback; all matched.

### Existing application regressions — passed
The existing 32 tests passed: 22 scoring/KPI tests, nine permission/safety tests, and one routing test. The added byte-for-byte Professional preservation check also passed: **33 executed Vitest tests passed**.

The optional local privileged-database Vitest wrappers are skipped without `EXPRESS_TEST_DATABASE_URL`; the ordinary sandbox connection lacks table-management permissions. They are not counted as passed Vitest cases. Their actual database rule assertions were executed successfully through privileged managed migrations instead. Repeatable standalone SQL suites are retained under `src/test/express-*.sql`.

Latest application build telemetry: **build OK**. No Express UI was created or claimed as browser-verified; this phase verified the authenticated database workflow and saved result readback directly.

## 9. Final state and remaining work

- Universal Version 1.1: eight categories and exactly 30 approved questions seeded.
- Six new tables secured; zero permanent Express assessment/answer/result/report test rows remain.
- Existing Professional and other application records unchanged.
- Supporting Mongolian explanations are generic guidance derived from the supplied evaluation themes and can be reviewed before publishing a future methodology version; the approved question text was not altered.
- The frontend question flow, verified QPay payment, automated PDF reports, and business-type-personalized recommendations remain later-phase work. No personalized recommendations were generated or tested in this database-only phase.
- The existing launch prerequisites in `roadmap.md` remain outside Phase 2; no permanent Super Admin or mailbox/OAuth verification was added here.

**Stop:** Phase 2 is complete. Await approval before starting Phase 3.
## Appendix — exact seeded questions

**Q01.** Танай байгууллага үйл ажиллагаандаа шаардлагатай хууль эрх зүйн бүртгэл, зөвшөөрөл болон холбогдох стандартын шаардлагыг хангадаг уу?

**Q02.** Хүнсний аюулгүй байдал, эрүүл ахуй, ариун цэврийн дотоод хяналтын тогтолцоотой юу?

**Q03.** Хүнсний түүхий эд, бүтээгдэхүүний гарал үүсэл, хадгалалт, хугацаа болон чанарын хяналтыг тогтмол хэрэгжүүлдэг үү?

**Q04.** Хүнсний бүтээгдэхүүн хүлээн авах, боловсруулах, үйлдвэрлэх, хадгалах, түгээх болон хэрэглэгчид хүргэх үе шат бүрд аюулгүй байдлын хяналт хийдэг үү?

**Q05.** Танай бүтээгдэхүүн, хоол, үйлчилгээний төрөл бүр тодорхой стандарт, жор, технологи эсвэл үйлчилгээний заавартай юу?

**Q06.** Бүтээгдэхүүн, хоол, үйлчилгээний өртөг, үнэ, чанарын харьцааг тогтмол тооцож, хянадаг уу?

**Q07.** Хэрэглэгчийн хэрэгцээ, зах зээлийн эрэлтэд нийцүүлэн бүтээгдэхүүн, меню, үйлчилгээний төрлөө хөгжүүлдэг үү?

**Q08.** Бүтээгдэхүүн, хоол, үйлчилгээний чанар, хэмжээ, савлагаа, танилцуулга болон хэрэглэгчид хүрэх нөхцөлийг тогтмол хянадаг уу?

**Q09.** Танай байгууллагын өдөр тутмын үйл ажиллагаа, ажлын процесс, ажил үүрэг тодорхой стандарт, зааврын дагуу явагддаг уу?

**Q10.** Худалдан авалт, бараа материал, агуулах, нөөцийн бүртгэл болон зарцуулалтыг тогтмол хянадаг уу?

**Q11.** Үйлдвэрлэл, үйлчилгээний явцад гарч буй хаягдал, алдагдал, гэмтэл болон нөөцийн үр ашиггүй зарцуулалтыг бүртгэж, бууруулдаг уу?

**Q12.** Үйл ажиллагааны бүтээмж, хүчин чадал, хугацаа, ажлын гүйцэтгэлийг хэмжиж, сайжруулдаг уу?

**Q13.** Танай байгууллага сар бүр орлого, зарлага, ашиг, алдагдлын санхүүгийн тайлан гаргадаг уу?

**Q14.** Бүтээгдэхүүний өртөг, ажиллах хүчний зардал болон үйл ажиллагааны зардлыг тусад нь тооцож, хянадаг уу?

**Q15.** Борлуулалтын төлөвлөгөө, төсөв, үнэ тогтоолт болон ашигт ажиллагааны тооцоолол хийдэг үү?

**Q16.** Мөнгөн урсгал, авлага, өглөг, татвар болон төлбөр тооцооны санхүүгийн удирдлагыг тогтмол хэрэгжүүлдэг үү?

**Q17.** Танай байгууллага зорилтот хэрэглэгч, зах зээлийн сегмент болон өрсөлдөгчдөө тодорхойлсон уу?

**Q18.** Борлуулалтын сарын болон жилийн төлөвлөгөө, зорилтот үзүүлэлттэй юу?

**Q19.** Бүтээгдэхүүн, үйлчилгээ болон брэндээ сурталчлах маркетингийн төлөвлөгөө, тогтмол үйл ажиллагаатай юу?

**Q20.** Боломжит хэрэглэгч, захиалга, борлуулалт, гэрээ болон харилцагчийн мэдээллийг бүртгэж, удирдах системтэй юу?

**Q21.** Хэрэглэгчид үзүүлэх үйлчилгээний стандарт, харилцааны заавар, үйлчилгээний шаардлагыг тодорхойлсон уу?

**Q22.** Хэрэглэгчийн сэтгэл ханамж, үйлчилгээний чанар, санал хүсэлтийг тогтмол хэмждэг үү?

**Q23.** Хэрэглэгчийн гомдол, санал хүсэлт, үйлчилгээний алдаа, доголдлыг бүртгэж, шийдвэрлэдэг үү?

**Q24.** Байнгын хэрэглэгчээ хадгалах, дахин худалдан авалт болон хэрэглэгчийн үнэнч байдлыг нэмэгдүүлэх арга хэмжээ хэрэгжүүлдэг үү?

**Q25.** Ажилтнуудын ажлын байрны тодорхойлолт, үүрэг хариуцлага, удирдлагын бүтэц тодорхой юу?

**Q26.** Ажилтнуудын мэргэжлийн ур чадвар, сургалт, хөгжүүлэлт болон ажлын гүйцэтгэлийн үнэлгээг тогтмол хэрэгжүүлдэг үү?

**Q27.** Ажилтнуудын ажлын бүтээмж, хөдөлмөрийн зохион байгуулалт, идэвх оролцоо, тогтвор суурьшлыг удирддаг уу?

**Q28.** Танай байгууллага тодорхой зорилго, жилийн бизнес төлөвлөгөө, хөгжлийн стратеги болон KPI үзүүлэлттэй юу?

**Q29.** Бизнесийн бүртгэл, санхүү, борлуулалт, нөөц болон хэрэглэгчийн мэдээллийг дижитал систем, программ хангамжаар удирддаг уу?

**Q30.** Шинэ бүтээгдэхүүн, үйлчилгээ хөгжүүлэх, зах зээлээ тэлэх, бизнесийн хүчин чадлаа нэмэгдүүлэх урт хугацааны төлөвлөгөөтэй юу?

Preservation note: the existing Professional assessment, answer and result tables contained zero rows at the before/after checks; all other existing table counts and content hashes also matched.
