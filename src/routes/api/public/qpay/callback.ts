import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { checkQPayPayment } from '@/lib/qpay.server';
import { startQuickReportJob } from '@/lib/quick-report-job.server';

// Verify.MN sends an unsigned GET signal; we never trust its query values and
// always re-check the invoice with the provider before recording payment.
// Recording is idempotent (an already-PAID order returns early), so repeated
// or late signals never count an invoice twice.
const querySchema = z.object({ order: z.string().uuid(), invoiceId: z.string().min(1).max(200) });

export const Route = createFileRoute('/api/public/qpay/callback')({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const parsed = querySchema.safeParse({ order: url.searchParams.get('order'), invoiceId: url.searchParams.get('invoiceId') });
        if (!parsed.success) return Response.json({ received: false }, { status: 400 });
        try {
          const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
          const { data: payment, error } = await supabaseAdmin.from('payments').select('order_id,amount,status,orders(quick_assessment_id)').eq('provider', 'qpay').eq('provider_reference', parsed.data.invoiceId).eq('order_id', parsed.data.order).maybeSingle();
          if (error || !payment) return Response.json({ received: true });
          if (payment.status === 'PAID') {
            if (payment.orders?.quick_assessment_id) await startQuickReportJob(payment.orders.quick_assessment_id);
            return Response.json({ received: true });
          }
          const result = await checkQPayPayment({ apiKey: process.env['VERIFY_API_KEY'] }, parsed.data.invoiceId, payment.amount);
          if (!result.verified) return Response.json({ received: true });
          const { error: verificationError } = await supabaseAdmin.rpc('record_quick_payment_verification', { _payload: {
            order_id: payment.order_id, provider_reference: parsed.data.invoiceId, provider_status: 'PAID', verified: true,
          } });
          if (verificationError) return Response.json({ received: false }, { status: 503 });
          if (payment.orders?.quick_assessment_id) await startQuickReportJob(payment.orders.quick_assessment_id);
          return Response.json({ received: true });
        } catch {
          return Response.json({ received: false }, { status: 503 });
        }
      },
    },
  },
});
