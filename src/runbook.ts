import { Runbook, RunbookStep, RunbookExecution, StepResult, SafetyContext } from './types.js';
import { checkSafety } from './safety.js';
import { log } from './audit.js';

const DESTRUCTIVE_KEYWORDS = /\b(rm|delete|drop|truncate|kill|restart|reboot|stop|destroy|purge|format)\b/i;

export function parseRunbook(markdown: string): Runbook {
  const lines = markdown.split('\n');
  const name = (lines.find(l => l.startsWith('# '))?.slice(2) ?? 'Untitled').trim();
  const descLine = lines.find(l => l.startsWith('> '));
  const description = descLine ? descLine.slice(2).trim() : '';

  const tags: string[] = [];
  const tagLine = lines.find(l => /^tags:/i.test(l.trim()));
  if (tagLine) {
    tags.push(...tagLine.replace(/^tags:\s*/i, '').split(',').map(t => t.trim()).filter(Boolean));
  }

  const steps: RunbookStep[] = [];
  let stepIdx = 0;

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^##\s+(?:Step\s+\d+[:.]\s*)?(.+)/i);
    if (!match) continue;

    const title = match[1].trim();
    let command: string | undefined;
    const descParts: string[] = [];

    for (let j = i + 1; j < lines.length && !lines[j].startsWith('## '); j++) {
      const codeFence = lines[j].match(/^```(\w*)$/);
      if (codeFence) {
        const cmdLines: string[] = [];
        for (let k = j + 1; k < lines.length && !lines[k].startsWith('```'); k++) {
          cmdLines.push(lines[k]);
          j = k;
        }
        j++; // skip closing fence
        command = cmdLines.join('\n').trim();
      } else if (lines[j].trim()) {
        descParts.push(lines[j].trim());
      }
    }

    const destructive = command ? DESTRUCTIVE_KEYWORDS.test(command) : false;
    steps.push({
      index: stepIdx++,
      title,
      command,
      description: descParts.join(' '),
      destructive,
      requiresApproval: destructive,
    });
  }

  return { name, description, tags, steps };
}

export async function executeRunbook(
  runbook: Runbook,
  safety: SafetyContext,
  executor: (cmd: string) => Promise<string> = async (cmd) => `[simulated] ${cmd}`,
): Promise<RunbookExecution> {
  const execution: RunbookExecution = {
    runbook,
    stepResults: [],
    dryRun: safety.dryRun,
    startedAt: new Date().toISOString(),
  };

  for (const step of runbook.steps) {
    const safetyResult = await checkSafety(step, safety);

    if (safetyResult === 'blocked') {
      execution.stepResults.push({ step, status: 'pending_approval', output: 'Blocked: approval denied or not available' });
      log({ action: 'step_blocked', actor: 'opensre', target: step.title, result: 'skipped' });
      continue;
    }

    if (safetyResult === 'dry_run') {
      execution.stepResults.push({ step, status: 'dry_run', output: `[DRY RUN] Would execute: ${step.command ?? 'no command'}` });
      log({ action: 'step_dry_run', actor: 'opensre', target: step.title, result: 'dry_run' });
      continue;
    }

    if (!step.command) {
      execution.stepResults.push({ step, status: 'skipped', output: 'No command to execute' });
      continue;
    }

    try {
      const output = await executor(step.command);
      execution.stepResults.push({ step, status: 'success', output });
      log({ action: 'step_executed', actor: 'opensre', target: step.title, result: 'success', details: { command: step.command } });
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      execution.stepResults.push({ step, status: 'failed', error });
      log({ action: 'step_failed', actor: 'opensre', target: step.title, result: 'failure', details: { error } });
      break; // stop on failure
    }
  }

  execution.completedAt = new Date().toISOString();
  return execution;
}
