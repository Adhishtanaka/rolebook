---
name: 04-data-modelling
description: "Step 4 of the Role Book, Data modelling (ER diagram): delivers ER diagram and table rules."
---

# 4. Data modelling (ER diagram)

## Who
- Leads: agent `rolebook:tech-lead`
- Helps: `rolebook:developer`, `rolebook:devops-engineer`, `rolebook:security`

- Tech lead (leads): Design tables, links and rules.
- Developer: Draft the SQL and check the queries the screens need.
- Security (shared): Mark personal data and how long to keep it.
- DevOps engineer: Check expected size and backup needs.

## Input, and who to ask
- requirements: Product manager
- use cases: Product manager
- data rules: Security (shared)
- expected volume: Business owner

In a factory run, you ask the user.
Fed by: 3. Use cases
Feeds: 5. Architecture and design doc, 6. API design

## Who decides what
- Tech lead: the model and constraints
- Security (shared): retention and protection

## Think about
- Which rule must never break?
- Who owns each row?
- Which queries run most?
- What changes over time, such as price?
- Money in cents, dates with time zones

## Deliverable: ER diagram and table rules
- [ ] tables
- [ ] fields and types
- [ ] links
- [ ] constraints
- [ ] indexes
- [ ] how long data is kept
- [ ] soft, hard or no delete for each table

Accepted when: Important rules are enforced by the database

Example: User 1 to many Booking, many to 1 Room. A rule blocks double booking.

Usual files: `docs/data-model.md`, `db/001_init.sql`
Add to `.factory/model.json`: tables, states (format: `${CLAUDE_PLUGIN_ROOT}/skills/factory/references/model.md`)

## Read
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/data.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s4.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-data.md

## In a factory run
The step id is `data`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context data
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate data decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate data review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Architecture and design doc (step `design`, skill `rolebook:05-architecture-and-design-doc`)
