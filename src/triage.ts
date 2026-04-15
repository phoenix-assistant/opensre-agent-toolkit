import { Incident, Severity, TriageResult } from './types.js';

const SEVERITY_PATTERNS: Array<{ severity: Severity; patterns: RegExp[]; confidence: number }> = [
  {
    severity: 'P0',
    confidence: 0.9,
    patterns: [
      /data\s*loss/i, /security\s*breach/i, /complete\s*(outage|down)/i,
      /all\s*(users?|customers?)\s*affected/i, /production\s*down/i,
      /database\s*down/i, /payment.*fail/i, /critical.*vulnerab/i,
    ],
  },
  {
    severity: 'P1',
    confidence: 0.8,
    patterns: [
      /major\s*(degradation|impact)/i, /partial\s*outage/i,
      /high\s*(latency|error\s*rate)/i, /service\s*unavailable/i,
      /replication\s*(lag|fail)/i, /disk\s*full/i, /oom|out\s*of\s*memory/i,
    ],
  },
  {
    severity: 'P2',
    confidence: 0.7,
    patterns: [
      /elevated\s*errors?/i, /slow\s*(response|query)/i,
      /degraded/i, /memory\s*leak/i, /certificate\s*expir/i,
      /queue\s*(backlog|growing)/i,
    ],
  },
  {
    severity: 'P3',
    confidence: 0.6,
    patterns: [
      /minor/i, /cosmetic/i, /low\s*priority/i, /warning/i, /informational/i,
    ],
  },
];

const RUNBOOK_SUGGESTIONS: Record<string, string[]> = {
  database: ['db-failover.md', 'db-connection-pool-reset.md'],
  memory: ['memory-leak-investigation.md', 'service-restart.md'],
  disk: ['disk-cleanup.md', 'volume-expansion.md'],
  latency: ['latency-investigation.md', 'cache-flush.md'],
  certificate: ['cert-renewal.md'],
  deploy: ['rollback-deployment.md'],
  network: ['network-diagnostics.md'],
  dns: ['dns-flush.md'],
  security: ['security-incident-response.md'],
  payment: ['payment-system-recovery.md'],
  queue: ['queue-drain.md', 'consumer-restart.md'],
};

export function triageIncident(incident: Incident): TriageResult {
  const text = `${incident.title} ${incident.description}`.toLowerCase();

  let matchedSeverity: Severity = 'P3';
  let matchedConfidence = 0.5;
  let reasoning = 'No specific patterns matched; defaulting to P3.';

  for (const rule of SEVERITY_PATTERNS) {
    for (const pattern of rule.patterns) {
      if (pattern.test(text)) {
        if (rule.confidence > matchedConfidence) {
          matchedSeverity = rule.severity;
          matchedConfidence = rule.confidence;
          reasoning = `Matched pattern "${pattern.source}" → ${rule.severity}`;
        }
      }
    }
  }

  // Override if incident already has severity
  if (incident.severity) {
    matchedSeverity = incident.severity;
    matchedConfidence = 1.0;
    reasoning = `Severity pre-set to ${incident.severity}`;
  }

  const suggestedRunbooks: string[] = [];
  for (const [keyword, runbooks] of Object.entries(RUNBOOK_SUGGESTIONS)) {
    if (text.includes(keyword)) {
      suggestedRunbooks.push(...runbooks);
    }
  }

  return {
    incident,
    severity: matchedSeverity,
    confidence: matchedConfidence,
    suggestedRunbooks: [...new Set(suggestedRunbooks)],
    reasoning,
  };
}

export function createIncident(title: string, description = ''): Incident {
  return {
    id: `inc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    description,
    timestamp: new Date().toISOString(),
  };
}
