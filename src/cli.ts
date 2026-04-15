#!/usr/bin/env node
import { triageIncident, createIncident } from './triage.js';
import { parseRunbook, executeRunbook } from './runbook.js';
import { createSafetyContext } from './safety.js';
import { formatAuditLog } from './audit.js';
import { startMcpServer } from './mcp.js';
import * as fs from 'node:fs';

const args = process.argv.slice(2);
const command = args[0];

function flag(name: string): string | undefined {
  const idx = args.indexOf(`--${name}`);
  return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : undefined;
}

function hasFlag(name: string): boolean {
  return args.includes(`--${name}`);
}

async function main() {
  switch (command) {
    case 'triage': {
      const title = flag('incident') ?? args.slice(1).join(' ');
      if (!title) { console.error('Usage: opensre triage --incident "description"'); process.exit(1); }
      const incident = createIncident(title);
      const result = triageIncident(incident);
      const emoji = { P0: '🔴', P1: '🟠', P2: '🟡', P3: '🟢' };
      console.log(`\n${emoji[result.severity]} Severity: ${result.severity} (confidence: ${(result.confidence * 100).toFixed(0)}%)`);
      console.log(`  Reasoning: ${result.reasoning}`);
      if (result.suggestedRunbooks.length) {
        console.log(`  Suggested Runbooks:`);
        result.suggestedRunbooks.forEach(r => console.log(`    • ${r}`));
      }
      break;
    }

    case 'run': {
      const file = flag('runbook');
      if (!file) { console.error('Usage: opensre run --runbook path/to/runbook.md'); process.exit(1); }
      const md = fs.readFileSync(file, 'utf-8');
      const runbook = parseRunbook(md);
      const dryRun = !hasFlag('execute');
      const safety = createSafetyContext({ dryRun, autoApprove: hasFlag('auto-approve') });
      console.log(`\n📋 Runbook: ${runbook.name} (${runbook.steps.length} steps, ${dryRun ? 'DRY RUN' : 'LIVE'})\n`);
      const execution = await executeRunbook(runbook, safety);
      for (const sr of execution.stepResults) {
        const icon = { success: '✅', dry_run: '🔍', skipped: '⏭️', failed: '❌', pending_approval: '🔒' }[sr.status];
        console.log(`  ${icon} Step ${sr.step.index}: ${sr.step.title} → ${sr.status}`);
        if (sr.output) console.log(`     ${sr.output}`);
        if (sr.error) console.log(`     Error: ${sr.error}`);
      }
      break;
    }

    case 'mcp': {
      await startMcpServer();
      break;
    }

    case 'audit': {
      console.log(formatAuditLog() || 'No audit entries.');
      break;
    }

    default:
      console.log(`OpenSRE — AI SRE Agent Toolkit v0.1.0

Commands:
  opensre triage --incident "description"   Classify severity & suggest runbooks
  opensre run --runbook file.md             Execute a runbook (dry-run by default)
  opensre run --runbook file.md --execute   Execute for real (requires approval for destructive steps)
  opensre mcp                               Start MCP server
  opensre audit                             Show audit log`);
  }
}

main().catch(err => { console.error(err); process.exit(1); });
