import { supabase } from '@/integrations/supabase/client';
export type AuthorizationDetails = {
  client?: { name?: string; client_name?: string; redirect_uri?: string };
  redirect_uri?: string;
  scope?: string;
  scopes?: string[];
  redirect_url?: string;
  redirect_to?: string;
};
type OAuthResponse = { data: AuthorizationDetails | null; error: { message: string } | null };
type OAuthMethods = {
  getAuthorizationDetails(id: string): Promise<OAuthResponse>;
  approveAuthorization(id: string): Promise<OAuthResponse>;
  denyAuthorization(id: string): Promise<OAuthResponse>;
};
// The auth SDK's beta OAuth namespace is kept behind this small local type boundary.
export const oauth = (supabase.auth as unknown as { oauth: OAuthMethods }).oauth;
export function authorizationRedirect(details: AuthorizationDetails | null) {
  const value = details?.redirect_url ?? details?.redirect_to;
  if (!value) throw new Error('Холболтын буцах хаяг ирсэнгүй. Дахин оролдоно уу.');
  return value;
}
export async function decideAuthorization(id: string, approve: boolean, methods: OAuthMethods = oauth) {
  const { data, error } = approve ? await methods.approveAuthorization(id) : await methods.denyAuthorization(id);
  if (error) throw new Error('Хүсэлт амжилтгүй боллоо. Дахин оролдоно уу.');
  return authorizationRedirect(data);
}
