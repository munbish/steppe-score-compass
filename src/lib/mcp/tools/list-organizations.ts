import { defineTool, ToolError } from '@lovable.dev/mcp-js';
import { supabaseForUser } from '../supabase';
export default defineTool({
  name: 'list_organizations', title: 'Байгууллагууд харах',
  description: 'List up to 100 organizations accessible to the signed-in caller under existing organization permissions.',
  inputSchema: {}, annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    const client = await supabaseForUser(ctx);
    const { data, error } = await client.from('organizations').select('id,name,business_type,location').order('name').limit(100).abortSignal(ctx.signal);
    if (error) throw new ToolError('Байгууллагын мэдээлэл унших боломжгүй байна.');
    const organizations = (data ?? []).map(row => ({ id: row.id, name: row.name, business_type: row.business_type, location: row.location }));
    return { content: [{ type: 'text', text: JSON.stringify(organizations) }], structuredContent: { organizations } };
  },
});
