import { describe, expect, it, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { oauth: {} } } }));
import { authorizationRedirect, decideAuthorization } from '@/lib/oauth-consent';
describe('OAuth consent decisions', () => {
  const target = 'https://assistant.example/callback?code=approved';
  it('approves with the same authorization ID and returns the provider redirect', async () => {
    const approveAuthorization=vi.fn().mockResolvedValue({data:{redirect_url:target},error:null});
    const methods={approveAuthorization,denyAuthorization:vi.fn(),getAuthorizationDetails:vi.fn()};
    expect(await decideAuthorization('auth-123',true,methods)).toBe(target);
    expect(approveAuthorization).toHaveBeenCalledWith('auth-123');
    expect(methods.denyAuthorization).not.toHaveBeenCalled();
  });
  it('denies rather than approving and supports redirect_to', async () => {
    const denyAuthorization=vi.fn().mockResolvedValue({data:{redirect_to:target},error:null});
    const methods={denyAuthorization,approveAuthorization:vi.fn(),getAuthorizationDetails:vi.fn()};
    expect(await decideAuthorization('auth-456',false,methods)).toBe(target);
    expect(denyAuthorization).toHaveBeenCalledWith('auth-456');
    expect(methods.approveAuthorization).not.toHaveBeenCalled();
  });
  it.each([true,false])('propagates failed decision %s instead of redirecting', async approve => {
    const failed=vi.fn().mockResolvedValue({data:null,error:{message:'provider failure'}});
    await expect(decideAuthorization('expired',approve,{approveAuthorization:failed,denyAuthorization:failed,getAuthorizationDetails:vi.fn()})).rejects.toThrow();
  });
  it('does not silently go home when a provider redirect is missing',()=>expect(()=>authorizationRedirect(null)).toThrow());
});
