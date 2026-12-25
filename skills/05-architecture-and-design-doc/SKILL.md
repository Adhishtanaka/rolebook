---
name: 05-architecture-and-design-doc
description: "Step 5 of the Role Book, Architecture and design doc: delivers Design doc with choices and risks."
---

# 5. Architecture and design doc

## Who
- Leads: agent `rolebook:tech-lead`
- Helps: `rolebook:developer`, `rolebook:devops-engineer`, `rolebook:security`

- Tech lead (leads): Write the parts, the tech choices, the other options and the risks.
- Developer: Write the sections for your own features.
- DevOps engineer: Say how it will run, scale and be watched.
- Security (shared): Mark where data crosses a trust boundary.

## Input, and who to ask
- requirements: Product manager
- use cases: Product manager
- ER diagram: Tech lead
- team skills: Tech lead

In a factory run, you ask the user.
Fed by: 4. Data modelling (ER diagram)
Feeds: 9. Design review, 8. Security and threat modelling

## Who decides what
- Tech lead: architecture and technology
- DevOps engineer: how it is hosted and watched

## Think about
- What is the simplest design that works?
- What fails first under load?
- What if a part is down?
- Can our team run it?

## Deliverable: Design doc with choices and risks
- [ ] parts diagram
- [ ] tech choices
- [ ] options rejected
- [ ] risks
- [ ] deploy and rollback plan
- [ ] what is stored in the browser or on the device

Accepted when: Another developer can build from it

Example: One web app, one API, one PostgreSQL database.

Usual files: `docs/design/overview.md`
Add to `.factory/model.json`: parts (format: `${CLAUDE_PLUGIN_ROOT}/skills/factory/references/model.md`)

## Read
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/data.md
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/apis.md
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/code.md
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/running.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s5.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-design.md

## In a factory run
The step id is `design`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context design
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate design decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate design review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
API design (step `api`, skill `rolebook:06-api-design`)
