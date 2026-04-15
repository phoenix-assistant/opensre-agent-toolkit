import { TriageResult } from '../types.js';

export interface DatadogConfig {
  apiKey: string;
  appKey: string;
  site?: string;
}

export class DatadogAdapter {
  private baseUrl: string;

  constructor(private config: DatadogConfig) {
    this.baseUrl = `https://api.${config.site ?? 'datadoghq.com'}/api/v1`;
  }

  async postEvent(triage: TriageResult): Promise<{ id: number }> {
    const alertMap = { P0: 'error', P1: 'error', P2: 'warning', P3: 'info' } as const;
    const body = {
      title: `[OpenSRE ${triage.severity}] ${triage.incident.title}`,
      text: `${triage.reasoning}\n\nSuggested runbooks: ${triage.suggestedRunbooks.join(', ') || 'none'}`,
      alert_type: alertMap[triage.severity],
      tags: [`severity:${triage.severity}`, 'source:opensre'],
    };

    const res = await fetch(`${this.baseUrl}/events`, {
      method: 'POST',
      headers: {
        'DD-API-KEY': this.config.apiKey,
        'DD-APPLICATION-KEY': this.config.appKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) throw new Error(`Datadog error: ${res.status}`);
    const data = await res.json() as { event: { id: number } };
    return { id: data.event.id };
  }

  async queryMetric(query: string, from: number, to: number): Promise<unknown> {
    const params = new URLSearchParams({ query, from: String(from), to: String(to) });
    const res = await fetch(`${this.baseUrl}/query?${params}`, {
      headers: { 'DD-API-KEY': this.config.apiKey, 'DD-APPLICATION-KEY': this.config.appKey },
    });
    if (!res.ok) throw new Error(`Datadog error: ${res.status}`);
    return res.json();
  }
}
