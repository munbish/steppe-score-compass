import { defineTool, ToolError } from '@lovable.dev/mcp-js';
import { z } from 'zod';
import { supabaseForUser } from '../supabase';
export default defineTool({
  name: 'list_express_assessments', title: 'Express үнэлгээний түүх',
  description: 'Read a page of Express history available to the caller, including stored scores; excludes phone numbers, payment details and private report links.',
  inputSchema: { page: z.number().int().min(0).max(100000).default(0).describe('Zero-based history page, 20 assessments per page.') },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ page }, ctx) => {
    const client = await supabaseForUser(ctx);
    const { data, error, count } = await client.from('quick_assessments').select('id,organization_id,business_name,business_type,status,scoring_version,updated_at,completed_at,quick_score_results(total_score,maturity_level)', { count: 'exact' }).order('updated_at', { ascending: false }).order('id').range(page * 20, page * 20 + 19).abortSignal(ctx.signal);
    if (error) throw new ToolError('Express үнэлгээний түүх уншигдсангүй.');
    const assessments = (data ?? []).map(row => ({ id: row.id, organization_id: row.organization_id, business_name: row.business_name, business_type: row.business_type, status: row.status, scoring_version: row.scoring_version, updated_at: row.updated_at, completed_at: row.completed_at, results: row.quick_score_results.map(result => ({ total_score: result.total_score, maturity_level: result.maturity_level })) }));
    return { content: [{ type: 'text', text: JSON.stringify(assessments) }], structuredContent: { assessments, count: count ?? 0, page } };
  },
});
