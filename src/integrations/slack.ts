import { TriageResult } from '../types.js';

export interface SlackConfig {
  token: string;
  channel: string;
}

export class SlackAdapter {
  constructor(private config: SlackConfig) {}

  async postTriageAlert(triage: TriageResult): Promise<{ ts: string }> {
    const emoji = { P0: '🔴', P1: '🟠', P2: '🟡', P3: '🟢' } as const;
    const blocks = [
      {
        type: 'header',
        text: { type: 'plain_text', text: `${emoji[triage.severity]} ${triage.severity}: ${triage.incident.title}` },
      },
      {
        type: 'section',
        text: { type: 'mrkdwn', text: `*Reasoning:* ${triage.reasoning}\n*Confidence:* ${(triage.confidence * 100).toFixed(0)}%` },
      },
    ];

    if (triage.suggestedRunbooks.length > 0) {
      blocks.push({
        type: 'section',
        text: { type: 'mrkdwn', text: `*Suggested Runbooks:*\n${triage.suggestedRunbooks.map(r => `• ${r}`).join('\n')}` },
      });
    }

    const res = await fetch('https://slack.com/api/chat.postMessage', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${this.config.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel: this.config.channel, blocks }),
    });

    if (!res.ok) throw new Error(`Slack error: ${res.status}`);
    const data = await res.json() as { ok: boolean; ts: string; error?: string };
    if (!data.ok) throw new Error(`Slack API error: ${data.error}`);
    return { ts: data.ts };
  }
}
