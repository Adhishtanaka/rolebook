---
name: 01-problem-definition
description: "Step 1 of the Role Book, Problem definition: delivers One-page problem note."
---

# 1. Problem definition

## Who
- Leads: agent `rolebook:product-manager`
- Helps: `rolebook:ux-designer`, `rolebook:tech-lead`

- Product manager (leads): Talk to guests and the property owner. Write the problem, the users, how success is measured and what you will not build.
- UI/UX designer: Watch how people book today and list their pain points.
- Tech lead: Say what is very hard or costly to build.

## Input, and who to ask
- user complaints and wishes: Users
- business goal and budget: Business owner
- how work is done today: UI/UX designer

In a factory run, you ask the user.
Fed by: nothing
Feeds: 2. Requirements

## Who decides what
- Product manager: what problem and what is out of scope
- Tech lead: whether it is technically realistic

## Think about
- Who hurts today and how often?
- How will we know it worked?
- What happens if we build nothing?
- What deadline or law limits us?

## Deliverable: One-page problem note
- [ ] users
- [ ] problem
- [ ] success measure
- [ ] out of scope
- [ ] limits (money, time, law)

Accepted when: The team can say in one sentence who it is for and what is left out

Example: "Guests book rooms online. No payments in version 1."

Usual files: `docs/problem.md`

## Read
- ${CLAUDE_PLUGIN_ROOT}/guide/s1.md
- ${CLAUDE_PLUGIN_ROOT}/guide/app.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-requirements.md

## In a factory run
The step id is `problem`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context problem
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate problem decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate problem review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Requirements (step `requirements`, skill `rolebook:02-requirements`)
