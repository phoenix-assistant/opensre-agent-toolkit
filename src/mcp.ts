import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { triageIncident, createIncident } from './triage.js';
import { parseRunbook, executeRunbook } from './runbook.js';
import { createSafetyContext } from './safety.js';
import { getAuditLog, formatAuditLog } from './audit.js';

export function createMcpServer(): McpServer {
  const server = new McpServer({ name: 'opensre', version: '0.1.0' });

  server.tool('triage', 'Triage an incident — classify severity and suggest runbooks', {
    title: z.string().describe('Incident title or description'),
    description: z.string().optional().describe('Additional details'),
  }, async ({ title, description }) => {
    const incident = createIncident(title, description);
    const result = triageIncident(incident);
    return {
      content: [{
        type: 'text' as const,
        text: JSON.stringify(result, null, 2),
      }],
    };
  });

  server.tool('run_runbook', 'Parse and execute a markdown runbook in dry-run mode', {
    markdown: z.string().describe('Runbook markdown content'),
    dryRun: z.boolean().optional().describe('Dry run mode (default: true)'),
  }, async ({ markdown, dryRun }) => {
    const runbook = parseRunbook(markdown);
    const safety = createSafetyContext({ dryRun: dryRun ?? true });
    const execution = await executeRunbook(runbook, safety);
    return {
      content: [{
        type: 'text' as const,
        text: JSON.stringify(execution, null, 2),
      }],
    };
  });

  server.tool('audit_log', 'Get the audit log of all OpenSRE actions', {}, async () => {
    return {
      content: [{
        type: 'text' as const,
        text: formatAuditLog() || 'No audit entries yet.',
      }],
    };
  });

  return server;
}

export async function startMcpServer(): Promise<void> {
  const server = createMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
