---
name: 24-monitoring
description: "Step 24 of the Role Book, Monitoring: metrics, logs, traces: delivers Dashboards and logs."
---

# 24. Monitoring: metrics, logs, traces

## Who
- Leads: agent `rolebook:devops-engineer`
- Helps: `rolebook:product-manager`, `rolebook:developer`

- DevOps engineer (leads): Set up collection and dashboards.
- Developer: Add useful logs and metrics to your code, without personal data.
- Product manager: Watch business numbers such as completed bookings.

## Input, and who to ask
- design doc: Tech lead
- key journeys: Product manager

In a factory run, you ask the user.
Fed by: 22. CD and release strategies
Feeds: 27. Incident response

## Who decides what
- DevOps engineer: tooling
- Developer: what to record

## Think about
- What question will I ask at 3 a.m.?
- Is personal data in logs?
- How long to keep and at what cost?

## Deliverable: Dashboards and logs
- [ ] metrics
- [ ] structured logs
- [ ] traces
- [ ] dashboards

Accepted when: You can find why one request failed

Example: Bookings per minute, error rate, response time.

Usual files: `docs/monitoring.md`

## Read
- ${CLAUDE_PLUGIN_ROOT}/guide/s24.md
- ${CLAUDE_PLUGIN_ROOT}/guide/d-run.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-monitoring.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-d-run.md

## In a factory run
The step id is `monitoring`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context monitoring
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate monitoring decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate monitoring review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
SLOs and alerting (step `alerts`, skill `rolebook:25-slos-and-alerting`)
