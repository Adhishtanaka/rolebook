---
name: 09-design-review
description: "Step 9 of the Role Book, Design review: delivers Review notes and decisions."
---

# 9. Design review

## Who
- Leads: agent `rolebook:tech-lead`
- Helps: `rolebook:product-manager`, `rolebook:developer`, `rolebook:qa-engineer`, `rolebook:devops-engineer`

- Tech lead (leads): Run the review and record decisions.
- Developer: Look for holes and simpler options.
- QA engineer: Ask how each risk will be tested.
- DevOps engineer: Ask how it is deployed and rolled back.
- Product manager: Confirm scope did not grow.

## Input, and who to ask
- design doc: Tech lead
- ER diagram: Tech lead
- screens: UI/UX designer
- threat list: Security (shared)

In a factory run, you ask the user.
Fed by: 5. Architecture and design doc
Feeds: 10. Repo and project setup

## Who decides what
- Tech lead: final design decision
- Product manager: scope changes

## Think about
- What did we assume?
- What cannot be undone later?
- Is something overbuilt?
- How do we roll back?

## Deliverable: Review notes and decisions
- [ ] comments
- [ ] decisions with reasons
- [ ] open questions
- [ ] approval

Accepted when: No open blocking question

Example: "What if two people click Book at the same time?"

Usual files: `docs/design-review.md`

## Read
- ${CLAUDE_PLUGIN_ROOT}/guide/s9.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-design.md

## In a factory run
The step id is `design-review`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context design-review
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate design-review decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate design-review review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Repo and project setup (step `setup`, skill `rolebook:10-repo-and-project-setup`)
