---
name: 27-incident-response
description: "Step 27 of the Role Book, Incident response: delivers Timeline and fixed service."
---

# 27. Incident response

## Who
- Leads: agent `rolebook:devops-engineer`
- Helps: `rolebook:product-manager`, `rolebook:tech-lead`, `rolebook:developer`, `rolebook:qa-engineer`, `rolebook:security`

- DevOps engineer (leads): On-call person answers, leads and stops the damage.
- Developer: Find the cause and fix it.
- Tech lead: Decide the hard trade-offs.
- Product manager: Tell users and the business.
- QA engineer: Check the fix.
- Security (shared): Lead if data may be exposed.

## Input, and who to ask
- alert or user report: Users
- dashboards: DevOps engineer
- runbooks: DevOps engineer

In a factory run, you ask the user.
Fed by: 24. Monitoring: metrics, logs, traces
Feeds: 28. Postmortems

## Who decides what
- DevOps engineer: incident lead
- Product manager: what to tell users
- Security (shared): data exposure

## Think about
- What stops the harm fastest?
- What changed recently?
- Who must know now?

## Deliverable: Timeline and fixed service
- [ ] timeline
- [ ] actions taken
- [ ] user message
- [ ] restored service

Accepted when: Users are served again and were told

Example: Double bookings appear after a release.

Usual files: `docs/runbooks/incident.md`

## Read
- ${CLAUDE_PLUGIN_ROOT}/guide/s27.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-incident.md

## In a factory run
The step id is `incident`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context incident
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate incident decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate incident review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Postmortems (step `postmortem`, skill `rolebook:28-postmortems`)
