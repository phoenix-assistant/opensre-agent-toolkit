import { AuditEntry } from './types.js';

const auditLog: AuditEntry[] = [];

export function log(entry: Omit<AuditEntry, 'timestamp'>): void {
  auditLog.push({ ...entry, timestamp: new Date().toISOString() });
}

export function getAuditLog(): ReadonlyArray<AuditEntry> {
  return auditLog;
}

export function clearAuditLog(): void {
  auditLog.length = 0;
}

export function formatAuditLog(): string {
  return auditLog
    .map(e => `[${e.timestamp}] ${e.result.toUpperCase()} ${e.action} by=${e.actor}${e.target ? ` target=${e.target}` : ''}`)
    .join('\n');
}
