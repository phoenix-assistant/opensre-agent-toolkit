import { RunbookStep, SafetyContext } from './types.js';

export type SafetyVerdict = 'proceed' | 'dry_run' | 'blocked';

export async function checkSafety(step: RunbookStep, ctx: SafetyContext): Promise<SafetyVerdict> {
  if (ctx.dryRun) return 'dry_run';

  if (step.destructive || step.requiresApproval) {
    if (!ctx.approvalCallback) return 'blocked';
    const approved = await ctx.approvalCallback(step);
    return approved ? 'proceed' : 'blocked';
  }

  return 'proceed';
}

export function createSafetyContext(opts: { dryRun?: boolean; autoApprove?: boolean } = {}): SafetyContext {
  return {
    dryRun: opts.dryRun ?? true, // default to dry-run for safety
    approvalCallback: opts.autoApprove
      ? async () => true
      : undefined,
  };
}
