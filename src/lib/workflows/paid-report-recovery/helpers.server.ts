import { generateQuickReportForAssessment } from '@/lib/quick-report.server';
import { isRecoverableReport, recoveryFailure, REPORT_RECOVERY_LIMIT } from './rules';

async function client() {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return supabaseAdmin;
}

export async function acquireRecovery(token: string) {
  const db = await client();
  const { data, error } = await db.rpc('acquire_quick_report_recovery', { _token: token });
  if (error) throw new Error('Could not acquire report recovery lock.');
  const { data: control, error: readError } = await db.from('quick_report_recovery_controls').select('paused_reason,last_outcome').eq('id', true).single();
  if (readError) throw new Error('Could not read report recovery status.');
  return { acquired: data === true, reason: control.paused_reason ?? control.last_outcome ?? 'Another check is active or this check is deferred.' };
}

export async function recoverMissingReport(token: string) {
  const db = await client();
  const { data: control, error: controlError } = await db.from('quick_report_recovery_controls').select('lease_token,lease_expires_at,paused_reason').eq('id', true).single();
  if (controlError) throw new Error('Could not read report recovery status.');
  if (control.lease_token !== token || control.paused_reason || !control.lease_expires_at || Date.parse(control.lease_expires_at) <= Date.now()) return { status: 'skipped', reason: 'Recovery is paused or its lock is no longer active.' };

  // Inner joins exclude missing assessments and orders; no customer contacts or tokens enter workflow results.
  const { data: records, error } = await db.from('quick_report_records')
    .select('assessment_id,report_version,report_status,report_content,generation_attempts,quick_assessments!inner(status,payment_status,scoring_version,orders!inner(status,service,payments!inner(status,provider,provider_status)))')
    .in('report_status', ['pending', 'failed']).is('report_storage_path', null)
    .eq('quick_assessments.status', 'completed').eq('quick_assessments.payment_status', 'PAID')
    .in('quick_assessments.scoring_version', ['quick-2.0', 'quick-2.1'])
    .eq('quick_assessments.orders.status', 'PAID').eq('quick_assessments.orders.service', 'FOOD BIZ SCORE Quick Assessment Report')
    .eq('quick_assessments.orders.payments.status', 'PAID')
    .eq('quick_assessments.orders.payments.provider', 'qpay')
    .eq('quick_assessments.orders.payments.provider_status', 'PAID')
    .order('created_at').limit(REPORT_RECOVERY_LIMIT);
  if (error) throw new Error('Could not find eligible paid reports.');
  const report = records[0];
  if (!report) return { status: 'idle', reason: 'No missing reports with confirmed real payments.' };
  if (report.report_version !== report.quick_assessments.scoring_version) return { status: 'skipped', reason: 'Historical report version does not match the assessment.' };
  if (!isRecoverableReport(report)) {
    const reason = 'Paused: an earlier AI generation has no saved content; review its outcome before authorizing another attempt.';
    const { error: pauseError } = await db.from('quick_report_recovery_controls').update({ paused_reason: reason, last_outcome: reason, updated_at: new Date().toISOString() }).eq('id', true).eq('lease_token', token);
    if (pauseError) throw new Error('Could not persist report recovery pause.');
    return { status: 'paused', assessmentId: report.assessment_id, reason };
  }
  try {
    await generateQuickReportForAssessment(report.assessment_id, 'https://foodbizscore.com');
    const { data: saved, error: savedError } = await db.from('quick_report_records').select('report_status,report_storage_path').eq('assessment_id', report.assessment_id).eq('report_version', report.report_version).single();
    if (savedError || saved.report_status !== 'generated' || !saved.report_storage_path) throw new Error('Report did not finish saving.');
    return { status: 'generated', assessmentId: report.assessment_id, reason: 'Private downloadable PDF saved.' };
  } catch (failure) {
    const { reason, deferred } = recoveryFailure(failure);
    const { error: pauseError } = await db.from('quick_report_recovery_controls').update({
      paused_reason: deferred ? null : reason,
      next_run_at: deferred ? new Date(Date.now() + 60 * 60 * 1000).toISOString() : null,
      last_outcome: reason, updated_at: new Date().toISOString(),
    }).eq('id', true).eq('lease_token', token);
    if (pauseError) throw new Error('Could not persist report recovery failure.');
    return { status: deferred ? 'deferred' : 'paused', assessmentId: report.assessment_id, reason };
  }
}

export async function releaseRecovery(token: string, outcome: string) {
  const db = await client();
  const { error } = await db.from('quick_report_recovery_controls').update({ lease_token: null, lease_expires_at: null, last_outcome: outcome, updated_at: new Date().toISOString() }).eq('id', true).eq('lease_token', token);
  if (error) throw new Error('Could not release report recovery lock.');
}