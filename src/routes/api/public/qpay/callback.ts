import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { checkQPayPayment } from '@/lib/qpay.server';
import { generateQuickReportForAssessment } from '@/lib/quick-report.server';

export const Route = createFileRoute('/api/public/qpay/callback')({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { invoice_id } = z.object({ invoice_id: z.string().min(1).max(200) }).parse(await request.json());
          const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
          const { data: payment, error } = await supabaseAdmin.from('payments').select('id,order_id,amount,provider,provider_reference').eq('provider', 'qpay').eq('provider_reference', invoice_id).single();
          if (error || !payment) return Response.json({ received: false }, { status: 404 });
          const config = {
            username: process.env['QPAY_USERNAME'],
            password: process.env['QPAY_PASSWORD'],
            invoiceCode: process.env['QPAY_INVOICE_CODE'],
            baseUrl: process.env['QPAY_BASE_URL'] ?? 'https://merchant.qpay.mn/v2',
          };
          const result = await checkQPayPayment(config, invoice_id, payment.amount);
          const { data: assessmentId, error: verifyError } = await supabaseAdmin.rpc('record_quick_payment_verification', { _payload: {
            order_id: payment.order_id,
            provider_reference: invoice_id,
            provider_status: result.status,
            verified: result.verified,
          } });
          if (verifyError || !assessmentId) return Response.json({ received: false }, { status: 400 });
          if (result.verified) await generateQuickReportForAssessment(assessmentId, new URL(request.url).origin);
          return Response.json({ received: true, status: result.status });
        } catch {
          return Response.json({ received: false }, { status: 400 });
        }
      },
    },
  },
});
