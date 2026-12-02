import { defineTool, ToolError } from '@lovable.dev/mcp-js';
import { z } from 'zod';
import { supabaseForUser } from '../supabase';
export default defineTool({
  name: 'list_professional_assessments', title: 'Professional үнэлгээ харах',
  description: 'Read saved Professional assessment summaries for an accessible organization; returns stored scores without recalculating them.',
  inputSchema: { organization_id: z.string().uuid().describe('Organization ID returned by list_organizations.') },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ organization_id }, ctx) => {
    const client = await supabaseForUser(ctx);
    const org = await client.from('organizations').select('id').eq('id', organization_id).abortSignal(ctx.signal).maybeSingle();
    if (org.error || !org.data) throw new ToolError('Байгууллага олдсонгүй эсвэл хандах эрхгүй.');
    const { data, error } = await client.from('assessments').select('id,status,scoring_version,updated_at,completed_at,score_results(overall,coverage)').eq('organization_id', organization_id).order('updated_at', { ascending: false }).limit(30).abortSignal(ctx.signal);
    if (error) throw new ToolError('Үнэлгээний мэдээлэл унших боломжгүй байна.');
    const assessments = (data ?? []).map(row => ({ id: row.id, status: row.status, scoring_version: row.scoring_version, updated_at: row.updated_at, completed_at: row.completed_at, result: row.score_results ? { overall: row.score_results.overall, coverage: row.score_results.coverage } : null }));
    return { content: [{ type: 'text', text: JSON.stringify(assessments) }], structuredContent: { assessments } };
  },
});
