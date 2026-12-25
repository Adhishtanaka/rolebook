---
name: 03-use-cases
description: "Step 3 of the Role Book, Use cases: delivers Use case tables, including failures."
---

# 3. Use cases

## Who
- Leads: agent `rolebook:product-manager`
- Helps: `rolebook:ux-designer`, `rolebook:developer`, `rolebook:qa-engineer`

- Product manager (leads): Write who does what, step by step, and the normal path.
- UI/UX designer: Turn each use case into a user flow.
- QA engineer: Add what can go wrong: empty input, double click, lost network.
- Developer: Ask about unclear steps before coding.

## Input, and who to ask
- requirements: Product manager
- user research: UI/UX designer

In a factory run, you ask the user.
Fed by: 2. Requirements
Feeds: 4. Data modelling (ER diagram), 7. UI design

## Who decides what
- Product manager: expected behaviour
- UI/UX designer: the order of user steps

## Think about
- Who else can do this?
- What if the user stops halfway?
- What if it is done twice?
- What if the network drops?

## Deliverable: Use case tables, including failures
- [ ] actor
- [ ] goal
- [ ] normal steps
- [ ] failure paths
- [ ] what must be true after

Accepted when: Each use case has its failure paths

Example: UC-2 Book a room. Failure: someone else took the room.

Usual files: `docs/use-cases.md`
Add to `.factory/model.json`: actors, usecases (format: `${CLAUDE_PLUGIN_ROOT}/skills/factory/references/model.md`)

## Read
- ${CLAUDE_PLUGIN_ROOT}/guide/s3.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-use-cases.md

## In a factory run
The step id is `use-cases`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context use-cases
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate use-cases decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate use-cases review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Data modelling (ER diagram) (step `data`, skill `rolebook:04-data-modelling`)
