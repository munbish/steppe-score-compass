import { createClient } from '@supabase/supabase-js';
import type { ToolContext } from '@lovable.dev/mcp-js';
import type { Database } from '@/integrations/supabase/types';

type RuntimeGlobals = typeof globalThis & {
  Deno?: { env?: { get?: (name: string) => string | undefined } };
  process?: { env?: Record<string, string | undefined> };
};
function runtimeEnv(name: string) {
  const runtime = globalThis as RuntimeGlobals;
  return runtime.Deno?.env?.get?.(name) ?? runtime.process?.env?.[name];
}
function configuredEnv(names: readonly string[]) {
  for (const name of names) { const value = runtimeEnv(name)?.trim(); if (value) return value; }
  return undefined;
}
function supabaseProjectUrl() {
  const url = configuredEnv(['SUPABASE_URL', 'VITE_SUPABASE_URL']) ?? import.meta.env['VITE_SUPABASE_URL'];
  if (!url) throw new Error('Backend URL is required');
  return url;
}
function supabasePublishableKey() {
  const direct = configuredEnv(['SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_PUBLISHABLE_KEY']);
  if (direct) return direct;
  const keyset = runtimeEnv('SUPABASE_PUBLISHABLE_KEYS');
  if (keyset) {
    try {
      const parsed: unknown = JSON.parse(keyset);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const keys = parsed as Record<string, unknown>;
        const key = [keys['default'], ...Object.values(keys)].find((v): v is string => typeof v === 'string' && v.trim().startsWith('sb_publishable_'))?.trim();
        if (key) return key;
      }
    } catch { /* Fall through to configured legacy keys. */ }
  }
  const legacy = configuredEnv(['SUPABASE_ANON_KEY', 'VITE_SUPABASE_ANON_KEY']) ?? import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'];
  if (legacy) return legacy;
  throw new Error('Backend publishable key is required');
}
export function supabaseForUser(ctx: ToolContext) {
  const token = ctx.getToken();
  if (!ctx.isAuthenticated() || !token) throw new Error('Verified OAuth authorization required');
  return createClient<Database>(supabaseProjectUrl(), supabasePublishableKey(), {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
