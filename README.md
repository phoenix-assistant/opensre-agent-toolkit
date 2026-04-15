# OpenSRE Agent Toolkit

AI-powered SRE agent framework for incident triage, runbook automation, and safety-first operations.

## Features

- **Incident Triage** — Classify severity (P0–P3) with pattern matching and suggest relevant runbooks
- **Runbook Engine** — Parse markdown runbooks and execute steps with safety gates
- **Safety First** — Dry-run by default, approval required for destructive operations
- **Integration Adapters** — PagerDuty, Datadog, Slack (config-based)
- **Audit Log** — Every action is logged for compliance and review
- **MCP Server** — Expose tools to AI agents via Model Context Protocol
- **CLI** — Quick triage from your terminal

## Install

```bash
npm install @phoenixaihub/opensre
```

## CLI Usage

```bash
# Triage an incident
opensre triage --incident "database down"

# Run a runbook (dry-run by default)
opensre run --runbook runbooks/db-failover.md

# Run for real with auto-approve
opensre run --runbook runbooks/db-failover.md --execute --auto-approve

# Start MCP server
opensre mcp
```

## Programmatic Usage

```typescript
import { triageIncident, createIncident, parseRunbook, executeRunbook, createSafetyContext } from '@phoenixaihub/opensre';

const incident = createIncident('database down', 'Primary DB not responding');
const result = triageIncident(incident);
console.log(result.severity);    // 'P0'
console.log(result.suggestedRunbooks); // ['db-failover.md', ...]
```

## MCP Integration

OpenSRE exposes three MCP tools:

| Tool | Description |
|------|-------------|
| `triage` | Classify incident severity and suggest runbooks |
| `run_runbook` | Parse and execute a markdown runbook |
| `audit_log` | Retrieve the audit trail |

## License

MIT
