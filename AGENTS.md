<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Permission helpers in the browser are presentation-only; authenticated server handlers and RLS authorize all private operations.
- Assessment writes use a single authorized, transactional database function; database scoring mirrors the fixed versioned TypeScript formulas to prevent partial saves and caller-supplied results.
- Admin operations use the caller's RLS-scoped client after a database role check, never an admin client for ordinary reads.
- Organization document keys begin with the organization UUID and use a private storage bucket so storage authorization matches tenant authorization.
- Team directories use the authorized minimal-contact database function, never broader profiles SELECT policies, to protect personal contact fields.
- Prospective consulting projects inherit access from their linked CRM lead; consultant lead ownership can only be claimed from unassigned to self, preventing private-lead disclosure by reassignment.
- Browser roles cannot mutate audit logs or recommendations or use table-management privileges; trusted database triggers and verified server processes are the write boundary.
- Express assessments use separate versioned quick_* tables and an authorized atomic database save function; this keeps Professional scoring and historical records independent.
- Express definitions are append-only and sealed when assessments reference them, while answer writes lock the parent assessment; this preserves historical methodology and prevents edits racing completion.
- Express report reservations remain locked with null storage paths until a later verified entitlement workflow; this prevents premature paid-report access.
- Express UI reads versioned definitions and stored results through authenticated server functions and saves only via the existing atomic RPC; browser calculations are limited to progress and sorting actual result categories.
- Express history and assessment/result routes stay separate from Professional, and draft navigation saves before changing categories; this avoids merged histories and lost in-page progress.
- The root entry waits for session hydration, then sends visitors to /auth and signed-in users to /dashboard; this makes registration and sign-in the public homepage without flashing demo data.
- Sitemap is router-derived (src/lib/sitemap.ts + /sitemap.xml route); every route sets staticData.sitemap, with the signed-in area excluded as a subtree, so private pages never get advertised.

- Authentication emails use the scaffolded managed handler and six React Email templates; keep verification and delivery in the SDK so account recovery remains reliable.
- Verify.MN sessions use a server-only adapter with callback omitted; polling is sequential every three seconds to avoid registering temporary callbacks.
- Phone verification tickets are HMAC-bound to the assessment, phone, provider session and expiry; completion rechecks Verify.MN rather than trusting browser verification state.
- QPay runs through Verify.MN (api.verify.mn) using VERIFY_API_KEY with the order id as Idempotency-Key; the unsigned GET callback is only a hint and every payment is re-checked with the provider and recorded via the idempotent RPC, so duplicate or late signals never double-count.
- Verify.MN phone checks run in TanStack server code (process.env VERIFY_API_KEY), not new Edge Functions; the key stays server-only.
- Quick Score no longer invokes eBarimt; historical receipt fields remain intact so earlier records are preserved.
- Paid Quick Score results render before PDF generation, which runs independently with private paid-only downloads; provider checks never wait for AI or receipt services.
- Consented completed Quick Score contacts (email or phone, either suffices) insert into existing CRM leads using the assessment UUID with duplicate-ignore semantics; retries preserve staff edits and directory reads remain role-checked and RLS-scoped.
- Quick Score answers may be saved before any phone check; the Verify.MN confirmation is shown the moment the fifteenth answer lands, and only a server-recorded verified phone (quick_assessments.verified_phone) lets the assessment be completed.
- QPay invoice creation throws when VERIFY_API_KEY is missing instead of creating a mock invoice, so a misconfigured server can never hand out reports without real payment.
- Agent integrations use SDK-generated /mcp routes, OAuth client-claim verification and a caller-scoped publishable database client; read-only tools preserve RLS and never expose anonymous resume credentials or payment/report secrets.
- OAuth consent uses the browser auth SDK and canonical local return paths across password, signup and existing social login; browser history tools live in the owning screen with fail-open static telemetry.
- Quick Score report Top improvements are selected in code (src/lib/quick-recommendations.ts): related questions merge into one business-problem theme, ranked by answer severity then risk group, only below-top answers count; the AI writes wording for given IDs only. This prevents duplicate or invented findings.
- Quick Score PDF uses a flowing writer with measured, unsplittable cards and computed page numbers; never fixed card heights or hardcoded page totals, so long Mongolian text cannot overlap.
- Paid-report recovery runs hourly through the registered App Workflow, one real-payment report per run with a database lease and persistent failure pauses; saved AI content is persisted before PDF rendering so recovery never blindly repeats uncertain inference.
- The SDK-emitted workflow route is owned solely to add mandatory sitemap exclusion; preserve its createStepsHandler authentication and do not replace workflow execution plumbing.
- Public SEO tags come from pageHead in src/lib/meta.ts with an explicit path (self canonical + og:url + robots); /auth is noindex and out of the sitemap, and og:image stays unset until an official brand image exists.
- Quick Score provider callbacks and report asset fetches use the fixed public origin, scores are returned to resume links only after PAID, and report signed URLs live 60 seconds.
