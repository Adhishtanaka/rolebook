---
name: 28-postmortems
description: "Step 28 of the Role Book, Postmortems: delivers Written review with actions."
---

# 28. Postmortems

## Who
- Leads: agent `rolebook:tech-lead`
- Helps: `rolebook:product-manager`, `rolebook:developer`, `rolebook:qa-engineer`, `rolebook:devops-engineer`

- Tech lead (leads): Run a blame-free meeting.
- Developer: Write the timeline and cause.
- QA engineer: Add the missing test.
- DevOps engineer: Add the missing alert.
- Product manager: Plan time for the actions.

## Input, and who to ask
- incident timeline: DevOps engineer
- logs: DevOps engineer
- fix: Developer

In a factory run, you ask the user.
Fed by: 27. Incident response
Feeds: 29. Maintenance

## Who decides what
- Tech lead: actions
- Product manager: when they are done

## Think about
- Why did the system allow it?
- Why was it not noticed earlier?
- Which action prevents the whole class of bug?

## Deliverable: Written review with actions
- [ ] what happened
- [ ] causes
- [ ] actions with owner and date

Accepted when: Actions have owners and dates; no blaming

Example: Why did no test catch the double booking?

Usual files: `docs/postmortems/practice.md`

## Read
- ${CLAUDE_PLUGIN_ROOT}/guide/s28.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-incident.md

## In a factory run
The step id is `postmortem`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context postmortem
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate postmortem decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate postmortem review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Release sign-off: go or not yet (step `launch`)
