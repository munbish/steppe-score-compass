/** Called only after the customer's assessment access has been verified. */
export async function saveQuickContactToCrm(assessmentId: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: assessment, error } = await supabaseAdmin.from('quick_assessments')
    .select('id,business_name,business_type,customer_name,customer_email,customer_phone,verified_phone,privacy_consent_at,status')
    .eq('id', assessmentId).in('scoring_version', ['quick-2.0', 'quick-2.1']).single();
  if (error) throw new Error('Холбоо барих мэдээлэл уншигдсангүй. Дахин оролдоно уу.');
  const email = assessment?.customer_email || null;
  const phone = assessment?.customer_phone || assessment?.verified_phone || null;
  // Either an email or a phone is enough; consent and completion are always required.
  if (!assessment || !assessment.privacy_consent_at || assessment.status !== 'completed' || (!email && !phone)) return;
  // Reuse the assessment UUID so retries never duplicate a lead or overwrite staff changes.
  const { error: saveError } = await supabaseAdmin.from('crm_leads').upsert({
    id: assessment.id,
    company_name: assessment.business_name,
    contact_person: assessment.customer_name,
    contact_email: email,
    contact_phone: phone,
    business_category: assessment.business_type,
    assessment_status: 'completed',
  }, { onConflict: 'id', ignoreDuplicates: true });
  if (saveError) throw new Error('CRM-д холбоо барих мэдээлэл хадгалагдсангүй. Дахин оролдоно уу.');
}