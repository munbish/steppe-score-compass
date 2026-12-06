import { generateQuickReportForAssessment } from '@/lib/quick-report.server';
import { reportIsStale, REPORT_STALE_MS } from '@/lib/quick-report-state';

export async function preparePaidReport(id: string, retry: boolean) {
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const { data: assessment, error } = await db.from('quick_assessments')
    .select('status,payment_status,scoring_version')
    .eq('id', id).single();
  if (error || !assessment || assessment.status !== 'completed' || assessment.payment_status !== 'PAID'
    || !['quick-2.0', 'quick-2.1'].includes(assessment.scoring_version)) {
    throw new Error('A completed assessment and verified real QPay payment are required.');
  }
  const { data: orders, error: orderError } = await db.from('orders').select('status,payments(status,provider,provider_status)')
    .eq('quick_assessment_id', id).eq('status', 'PAID').order('created_at', { ascending: false }).limit(2);
  if (orderError || !orders?.some((order) => order.payments.some((payment) => payment.provider === 'qpay' && payment.status === 'PAID' && payment.provider_status === 'PAID'))) {
    throw new Error('A verified real QPay payment is required.');
  }
  const { data: report, error: reportError } = await db.from('quick_report_records')
    .select('report_status,report_storage_path,report_content,updated_at')
    .eq('assessment_id', id).eq('report_version', assessment.scoring_version).single();
  if (reportError || !report) throw new Error('Report reservation is missing.');
  if (report.report_status === 'generated' && report.report_storage_path) return { status: 'generated' };
  if (reportIsStale(report.report_status, report.updated_at)) {
    // A fresh workflow never repeats an uncertain AI request. Only an explicit retry may reclaim it.
    if (!retry) throw new Error('Interrupted generation needs an explicit customer or administrator retry.');
    const { data: reclaimed, error: reclaimError } = await db.from('quick_report_records')
      .update({ report_status: 'failed', last_error: 'Interrupted generation; explicit retry authorized.' })
      .eq('assessment_id', id).eq('report_version', assessment.scoring_version)
      .eq('report_status', 'generating').eq('updated_at', report.updated_at)
      .lt('updated_at', new Date(Date.now() - REPORT_STALE_MS).toISOString()).select('id');
    if (reclaimError || !reclaimed?.length) throw new Error('Another report operation is active.');
  } else if (report.report_status === 'generating') {
    throw new Error('Another report operation is active.');
  } else if (report.report_status === 'failed' && !report.report_content && !retry) {
    throw new Error('An uncertain AI outcome needs an explicit retry.');
  }
  await generateQuickReportForAssessment(id, 'https://foodbizscore.com');
  return { status: 'generated' };
}