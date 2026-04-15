import { describe, it, expect } from 'vitest';
import { triageIncident, createIncident } from '../src/triage.js';
import { parseRunbook, executeRunbook } from '../src/runbook.js';
import { createSafetyContext } from '../src/safety.js';
import { getAuditLog, clearAuditLog } from '../src/audit.js';

describe('triageIncident', () => {
  it('classifies database down as P0', () => {
    const incident = createIncident('database down', 'Primary database is not responding');
    const result = triageIncident(incident);
    expect(result.severity).toBe('P0');
    expect(result.confidence).toBeGreaterThanOrEqual(0.9);
    expect(result.suggestedRunbooks).toContain('db-failover.md');
  });

  it('classifies high latency as P1', () => {
    const incident = createIncident('high latency on API', 'Response times > 5s');
    const result = triageIncident(incident);
    expect(result.severity).toBe('P1');
  });

  it('classifies elevated errors as P2', () => {
    const incident = createIncident('elevated errors in checkout service');
    const result = triageIncident(incident);
    expect(result.severity).toBe('P2');
  });

  it('defaults to P3 for unknown incidents', () => {
    const incident = createIncident('button color is wrong');
    const result = triageIncident(incident);
    expect(result.severity).toBe('P3');
  });

  it('respects pre-set severity', () => {
    const incident = createIncident('something');
    incident.severity = 'P1';
    const result = triageIncident(incident);
    expect(result.severity).toBe('P1');
    expect(result.confidence).toBe(1.0);
  });
});

describe('parseRunbook', () => {
  const md = `# DB Failover
> Failover to secondary database

tags: database, failover

## Step 1: Check replication lag
\`\`\`bash
psql -c "SELECT pg_last_wal_replay_lsn()"
\`\`\`

## Step 2: Promote secondary
\`\`\`bash
pg_ctl promote -D /var/lib/postgresql/data
\`\`\`

## Step 3: Restart application
\`\`\`bash
systemctl restart myapp
\`\`\`
`;

  it('parses runbook name and steps', () => {
    const rb = parseRunbook(md);
    expect(rb.name).toBe('DB Failover');
    expect(rb.description).toBe('Failover to secondary database');
    expect(rb.steps).toHaveLength(3);
    expect(rb.tags).toContain('database');
  });

  it('marks restart as destructive', () => {
    const rb = parseRunbook(md);
    const restartStep = rb.steps.find(s => s.title.includes('Restart'));
    expect(restartStep?.destructive).toBe(true);
  });
});

describe('executeRunbook', () => {
  const md = `# Test
## Step 1: Safe step
\`\`\`bash
echo hello
\`\`\`
## Step 2: Dangerous step
\`\`\`bash
rm -rf /tmp/test
\`\`\`
`;

  it('dry-run mode skips all commands', async () => {
    const rb = parseRunbook(md);
    const safety = createSafetyContext({ dryRun: true });
    const exec = await executeRunbook(rb, safety);
    expect(exec.dryRun).toBe(true);
    expect(exec.stepResults.every(s => s.status === 'dry_run')).toBe(true);
  });

  it('blocks destructive steps without approval', async () => {
    clearAuditLog();
    const rb = parseRunbook(md);
    const safety = createSafetyContext({ dryRun: false });
    const exec = await executeRunbook(rb, safety);
    const dangerous = exec.stepResults.find(s => s.step.destructive);
    expect(dangerous?.status).toBe('pending_approval');
  });

  it('executes with auto-approve', async () => {
    const rb = parseRunbook(md);
    const safety = createSafetyContext({ dryRun: false, autoApprove: true });
    const exec = await executeRunbook(rb, safety);
    expect(exec.stepResults.every(s => s.status === 'success')).toBe(true);
    expect(getAuditLog().length).toBeGreaterThan(0);
  });
});
