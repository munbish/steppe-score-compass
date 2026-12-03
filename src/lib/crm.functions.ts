import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const getCrmLeads = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ page: z.number().int().min(0).max(10000) }))
  .handler(async ({ data, context }) => {
    const roles = await Promise.all(['super_admin', 'consultant'].map((role) =>
      context.supabase.rpc('has_role', { _user_id: context.userId, _role: role as 'super_admin' | 'consultant' })));
    if (roles.some((role) => role.error) || !roles.some((role) => role.data)) throw new Error('CRM мэдээлэл үзэх эрхгүй байна.');
    const { data: rows, count, error } = await context.supabase.from('crm_leads')
      .select('id,company_name,contact_person,contact_email,contact_phone,business_category,assessment_status,stage,created_at', { count: 'exact' })
      .order('created_at', { ascending: false }).order('id').range(data.page * 25, data.page * 25 + 24);
    if (error) throw new Error('CRM мэдээлэл уншигдсангүй.');
    return { rows: rows ?? [], count: count ?? 0 };
  });