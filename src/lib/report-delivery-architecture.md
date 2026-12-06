# Report delivery boundaries
- Payment verification dispatches a durable per-assessment workflow; the result screen only reads status, so closing the browser cannot cancel PDF generation.
- PDF generation never automatically replays an uncertain AI outcome. Explicit customer/admin retries may reclaim a generation older than fifteen minutes; generated files remain unchanged.
- Original customer email is saved on the assessment, verified through an opaque token or the existing verified account, and never replaced by later browser input.
- Managed email sends use existing report-row tracking rather than email queue infrastructure. One stable provider key protects every attempt of a send; a resend is an atomic, limited new event.
- Email links carry HMAC-protected, email-hash-bound access tickets; the handler rechecks original recipient, verification, paid access and the private file before issuing a 60-second download.
- Existing published recovery v1 and its helpers remain unchanged; new event-driven workflows own normal report and email processing.