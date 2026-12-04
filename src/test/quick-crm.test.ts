import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ read: vi.fn(), upsert: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: {
  from: (table: string) => table === 'crm_leads' ? { upsert: mocks.upsert } : {
    select: () => ({ eq: () => ({ in: () => ({ single: mocks.read }) }) }),
  },
} }));
import { saveQuickContactToCrm } from '@/lib/quick-crm.server';

const assessment = { id: 'adc1a0ad-89df-45b8-8ef5-5fbbafc9dded', business_name: 'Тест кафе', business_type: 'restaurant_cafe', customer_name: 'Тест хэрэглэгч', customer_email: 'customer@example.com', customer_phone: '99112233', privacy_consent_at: '2026-12-03T09:00:00Z', status: 'completed' };
beforeEach(() => { vi.clearAllMocks(); mocks.read.mockResolvedValue({ data: assessment, error: null }); mocks.upsert.mockResolvedValue({ error: null }); });
describe('Quick Score CRM contacts', () => {
  it('stores the provided email and phone with the assessment key without overwriting staff edits', async () => {
    await saveQuickContactToCrm(assessment.id);
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ id: assessment.id, contact_email: 'customer@example.com', contact_phone: '99112233', company_name: 'Тест кафе' }), { onConflict: 'id', ignoreDuplicates: true });
  });
  it('stores a consented contact that gave only an email', async () => {
    mocks.read.mockResolvedValue({ data: { ...assessment, customer_phone: null, verified_phone: null }, error: null });
    await saveQuickContactToCrm(assessment.id);
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ contact_email: 'customer@example.com', contact_phone: null }), expect.anything());
  });
  it('stores a consented contact that gave only a phone', async () => {
    mocks.read.mockResolvedValue({ data: { ...assessment, customer_email: null }, error: null });
    await saveQuickContactToCrm(assessment.id);
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ contact_email: null, contact_phone: '99112233' }), expect.anything());
  });
  it('does not store a contact without privacy consent', async () => {
    mocks.read.mockResolvedValue({ data: { ...assessment, privacy_consent_at: null }, error: null });
    await saveQuickContactToCrm(assessment.id);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it('does not store unfinished assessment contacts', async () => {
    mocks.read.mockResolvedValue({ data: { ...assessment, status: 'in_progress' }, error: null });
    await saveQuickContactToCrm(assessment.id);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it('surfaces a failed CRM save so contact completion can be retried', async () => {
    mocks.upsert.mockResolvedValue({ error: { code: 'connection_failure' } });
    await expect(saveQuickContactToCrm(assessment.id)).rejects.toThrow('CRM');
  });
});