import { describe, expect, it, vi } from 'vitest';
const createClient=vi.hoisted(()=>vi.fn(()=>({callerScoped:true})));
vi.mock('@supabase/supabase-js',()=>({createClient}));
import type { ToolContext } from '@lovable.dev/mcp-js';
import { supabaseForUser } from '@/lib/mcp/supabase';
describe('MCP caller database boundary',()=>{
 it('refuses unauthenticated access rather than falling back to anonymous',()=>{
  const ctx={getToken:()=>undefined,isAuthenticated:()=>false} as unknown as ToolContext;
  createClient.mockClear();
  expect(()=>supabaseForUser(ctx)).toThrow('Verified OAuth');
  expect(createClient).not.toHaveBeenCalled();
 });
 it('requires a verified caller token even if authenticated state is true',()=>{
  const ctx={getToken:()=>undefined,isAuthenticated:()=>true} as unknown as ToolContext;
  expect(()=>supabaseForUser(ctx)).toThrow('Verified OAuth');
 });
 it('uses only the verified caller bearer with no persisted session',()=>{
  const ctx={getToken:()=> 'test-verified-oauth',isAuthenticated:()=>true} as unknown as ToolContext;
  supabaseForUser(ctx);
  expect(createClient).toHaveBeenLastCalledWith(expect.any(String),expect.any(String),{
   global:{headers:{Authorization:'Bearer test-verified-oauth'}},auth:{persistSession:false,autoRefreshToken:false},
  });
 });
});
