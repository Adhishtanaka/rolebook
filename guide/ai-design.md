## Step 4 Design document and review

### Before AI
One engineer wrote a design document. Senior engineers read it when they had time. Many teams skipped it.

### With AI
AI drafts the document, gives two or three options, and then attacks the design as a reviewer. A person still makes the decision and signs it.

### Example: room booking app

**Example prompt**

```
Write docs/design/booking-hold.md, maximum 2 pages.
Topic: how we hold a room for 10 minutes during payment.

Include: goal, 2 options with good and bad points, your
choice, data changes, failure cases, how we roll back.

--- then start a NEW chat, and paste only the document ---

You are a strict senior reviewer. Find the 5 most serious
problems in this design. For each one: what breaks, when,
and the smallest fix. If something is fine, say nothing.
```

#### A human must check
- Do you understand the chosen option well enough to explain it without AI?
- Is the simplest option there? Example: a `held_until` column and a small cleanup job, not a new queue system.
- What happens when the payment service is slow or down?
- Is there a rollback plan?

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| AI suggests a big-company design: many services, queues and caches. | State your real size in the prompt: “12 rooms, 50 bookings a day, one developer.” |
| The same chat writes and reviews, so it defends its own idea. | Review in a new chat, or with a different model. |
| Long documents that nobody reads. | Set a limit of two pages. |

### Checklist
- At least two options compared
- Reviewed in a fresh chat
- Failure and rollback written
- A person made the decision

The full step without AI, with real code
