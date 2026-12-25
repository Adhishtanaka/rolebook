## Step 2 Use cases

### Before AI
An analyst wrote the main story (“guest books a room”). Strange cases were found by testers or by angry users.

### With AI
AI is good at making a long list of edge cases quickly. You choose which ones matter and define the right result for each one.

**Limited public information.** I found no detailed public article from Meta, Microsoft or Google about how their teams write use cases with AI. The example below is general practice.

### Example: room booking app

**Example prompt**

```
Read docs/requirements.md.
Write the use case "Guest books a room" in this form:
actor, start condition, main steps, result.

Then list edge cases in a table:
case | what can happen | question for me

Think about: two guests and one room, payment fails after
the room is held, double click on Pay, guest closes the
browser, summer time change, check-out before check-in,
staff blocks a room that is already booked.

Do not decide the correct result. Ask me.
```

#### A human must check
- Did you choose the result for each important case? Example: “If payment fails, keep the room held for 10 minutes, then release it.”
- Can each case become a test in Given / When / Then form?
- Are staff and admin cases there, not only guest cases?

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| You get 80 edge cases, and most do not matter. | Score each one: how likely, how bad. Keep the top 10 to 15 for version 1. |
| AI decides a business rule quietly, for example a free cancellation period. | Write “ask me, do not decide” in the prompt. Search the text for rules you did not give. |
| Only the happy path is detailed. | Ask for at least one failure for every step. |

### Checklist
- Main path written for each user type
- Top edge cases have a decided result
- Each case can become a test

The full step without AI, with real code
