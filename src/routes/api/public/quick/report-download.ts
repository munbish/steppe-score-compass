import { createFileRoute } from '@tanstack/react-router';
import { resolveReportEmailTicket } from '@/lib/quick-email.server';
export const Route = createFileRoute('/api/public/quick/report-download')({ staticData: { sitemap: false }, server: { handlers: {
  GET: async ({ request }) => {
    try {
      const ticket = new URL(request.url).searchParams.get('ticket');
      if (!ticket) throw new Error('Missing report link.');
      const url = await resolveReportEmailTicket(ticket);
      return new Response(null, { status: 302, headers: { Location: url, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
    } catch {
      return new Response('Тайлангийн холбоос хүчингүй эсвэл хугацаа дууссан байна. Үнэлгээний хувийн хуудсаас дахин татна уу.', { status: 403, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
    }
  },
} } });