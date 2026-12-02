import { describe, expect, it } from 'vitest';
import { oauthReturnPath } from '@/lib/oauth-return-path';
describe('OAuth local return path', () => {
  it('preserves the consent authorization, query and fragment', () => {
    expect(oauthReturnPath('/.lovable/oauth/consent?authorization_id=abc&x=1#decision')).toBe('/.lovable/oauth/consent?authorization_id=abc&x=1#decision');
  });
  it.each(['//outside.invalid', '/\\outside.invalid/', 'https://outside.invalid', '/path\n', null, 12])('rejects unsafe return %s', value => {
    expect(oauthReturnPath(value)).toBe('/');
  });
  it('uses URL canonicalization only once', () => { expect(oauthReturnPath('/a/../.lovable/oauth/consent?authorization_id=a%2Fb')).toBe('/.lovable/oauth/consent?authorization_id=a%2Fb'); });
});
