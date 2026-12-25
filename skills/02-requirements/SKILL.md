---
name: 02-requirements
description: "Step 2 of the Role Book, Requirements: delivers Numbered requirement list."
---

# 2. Requirements

## Who
- Leads: agent `rolebook:product-manager`
- Helps: `rolebook:tech-lead`, `rolebook:qa-engineer`, `rolebook:security`

- Product manager (leads): Write each requirement as one numbered, testable sentence. Set priorities.
- Tech lead: Add speed, security and availability needs.
- QA engineer: Challenge every sentence: "How will I test this?"
- Security (shared): Say what personal data rules apply.

## Input, and who to ask
- problem note: Product manager
- rules of the business: Business owner
- privacy rules: Security (shared)
- speed and uptime needs: Tech lead

In a factory run, you ask the user.
Fed by: 1. Problem definition
Feeds: 3. Use cases, 12. Testing

## Who decides what
- Product manager: priority and scope
- Tech lead: technical targets
- Security (shared): rules that are mandatory

## Think about
- Can each line be tested?
- Words like "fast" need a number
- What about money, time zones, two users at once?
- What personal data do we really need?

## Deliverable: Numbered requirement list
- [ ] numbered requirements
- [ ] priority of each
- [ ] how each is tested
- [ ] speed, security, uptime targets

Accepted when: Every requirement can be tested

Example: REQ-3: a room must never have two active bookings for the same night.

Usual files: `docs/requirements.md`
Add to `.factory/model.json`: requirements (format: `${CLAUDE_PLUGIN_ROOT}/skills/factory/references/model.md`)

## Read
- ${CLAUDE_PLUGIN_ROOT}/guide/s2.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-requirements.md

## In a factory run
The step id is `requirements`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context requirements
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate requirements decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate requirements review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Use cases (step `use-cases`, skill `rolebook:03-use-cases`)
