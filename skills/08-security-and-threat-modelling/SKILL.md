---
name: 08-security-and-threat-modelling
description: "Step 8 of the Role Book, Security and threat modelling: delivers Threat list with a fix for each."
---

# 8. Security and threat modelling

## Who
- Leads: agent `rolebook:security`
- Helps: `rolebook:tech-lead`, `rolebook:developer`, `rolebook:qa-engineer`

- Security (shared) (leads): Lead a session: how could someone abuse this?
- Tech lead: Choose login, permissions and data protection.
- Developer: Plan input checks and permission checks.
- QA engineer: Turn each threat into a test.

## Input, and who to ask
- design doc: Tech lead
- ER diagram: Tech lead
- API list: Developer

In a factory run, you ask the user.
Fed by: 5. Architecture and design doc
Feeds: nothing

## Who decides what
- Security (shared): severity
- Tech lead: the fix
- Product manager: accepting a business risk

## Think about
- What is worth stealing?
- Where does untrusted input enter?
- Can user A reach user B's data?
- What goes into logs?

## Deliverable: Threat list with a fix for each
- [ ] assets
- [ ] threats
- [ ] fix for each
- [ ] owner
- [ ] accepted risks

Accepted when: High risks have an owner and a fix

Example: Threat: a guest reads another guest's booking by changing the ID. Fix: check the owner.

Usual files: `docs/threats.md`
Add to `.factory/model.json`: threats (format: `${CLAUDE_PLUGIN_ROOT}/skills/factory/references/model.md`)

## Read
- ${CLAUDE_PLUGIN_ROOT}/guide/s8.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-security.md

## In a factory run
The step id is `threats`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context threats
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate threats decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate threats review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Design review (step `design-review`, skill `rolebook:09-design-review`)
