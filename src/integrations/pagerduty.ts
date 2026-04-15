import { Incident, TriageResult } from '../types.js';

export interface PagerDutyConfig {
  apiKey: string;
  serviceId?: string;
  baseUrl?: string;
}

export class PagerDutyAdapter {
  constructor(private config: PagerDutyConfig) {}

  async createIncident(triage: TriageResult): Promise<{ id: string; url: string }> {
    const urgency = triage.severity <= 'P1' ? 'high' : 'low';
    const body = {
      incident: {
        type: 'incident',
        title: `[${triage.severity}] ${triage.incident.title}`,
        urgency,
        service: this.config.serviceId ? { id: this.config.serviceId, type: 'service_reference' } : undefined,
        body: { type: 'incident_body', details: triage.reasoning },
      },
    };

    const res = await fetch(`${this.config.baseUrl ?? 'https://api.pagerduty.com'}/incidents`, {
      method: 'POST',
      headers: {
        'Authorization': `Token token=${this.config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) throw new Error(`PagerDuty error: ${res.status} ${await res.text()}`);
    const data = await res.json() as { incident: { id: string; html_url: string } };
    return { id: data.incident.id, url: data.incident.html_url };
  }

  async getIncident(id: string): Promise<Incident> {
    const res = await fetch(`${this.config.baseUrl ?? 'https://api.pagerduty.com'}/incidents/${id}`, {
      headers: { 'Authorization': `Token token=${this.config.apiKey}` },
    });
    if (!res.ok) throw new Error(`PagerDuty error: ${res.status}`);
    const data = await res.json() as { incident: { id: string; title: string; description: string; created_at: string } };
    return {
      id: data.incident.id,
      title: data.incident.title,
      description: data.incident.description ?? '',
      timestamp: data.incident.created_at,
      source: 'pagerduty',
    };
  }
}
