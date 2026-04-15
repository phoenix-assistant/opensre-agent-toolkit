export type Severity = 'P0' | 'P1' | 'P2' | 'P3';

export interface Incident {
  id: string;
  title: string;
  description: string;
  severity?: Severity;
  source?: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export interface TriageResult {
  incident: Incident;
  severity: Severity;
  confidence: number;
  suggestedRunbooks: string[];
  reasoning: string;
}

export interface RunbookStep {
  index: number;
  title: string;
  command?: string;
  description: string;
  destructive: boolean;
  requiresApproval: boolean;
}

export interface Runbook {
  name: string;
  description: string;
  tags: string[];
  steps: RunbookStep[];
}

export interface RunbookExecution {
  runbook: Runbook;
  stepResults: StepResult[];
  dryRun: boolean;
  startedAt: string;
  completedAt?: string;
}

export interface StepResult {
  step: RunbookStep;
  status: 'success' | 'skipped' | 'failed' | 'pending_approval' | 'dry_run';
  output?: string;
  error?: string;
}

export interface SafetyContext {
  dryRun: boolean;
  approvalCallback?: (step: RunbookStep) => Promise<boolean>;
}

export interface AuditEntry {
  timestamp: string;
  action: string;
  actor: string;
  target?: string;
  details?: Record<string, unknown>;
  result: 'success' | 'failure' | 'skipped' | 'dry_run';
}

export interface IntegrationConfig {
  pagerduty?: { apiKey: string; serviceId?: string };
  datadog?: { apiKey: string; appKey: string; site?: string };
  slack?: { token: string; channel: string };
}
