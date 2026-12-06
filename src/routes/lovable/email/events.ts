import { createFileRoute } from '@tanstack/react-router';
import { createEmailWebhookHandler } from '@lovable.dev/email-js';

export const Route = createFileRoute('/lovable/email/events')({ staticData: { sitemap: false }, server: { handlers: {
  POST: async ({ request }) => {
    const apiKey = process.env['LOVABLE_API_KEY'];
    if (!apiKey) return new Response('Email events unavailable', { status: 503 });
    return createEmailWebhookHandler({ apiKey, on: {
      'email.bounced': async (event) => {
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { error } = await supabaseAdmin.from('quick_report_records').update({ email_status: 'BOUNCED', email_last_error: 'Recipient mail server rejected the message.' })
          .eq('email_provider_message_id', event.data.message_id).eq('email_status', 'SENT');
        if (error) throw new Error('Could not record report email bounce.');
      },
    } })(request);
  },
} } });