## Step 16 Adding a feature

### Before AI
Idea, ticket, design, code, test, release. Each step waited for another person.

### With AI
The steps are the same but shorter, and one person can do more of them. The risk is also new: building is cheap, so you may build things that nobody needs.

### Example: room booking app

**Example prompt**

```
New feature: guests can add breakfast to a booking.
Read AGENTS.md, docs/use-cases.md and the booking code.

First, only a report:
- which parts change: tables, API, screens, emails,
  reports, tests
- what could break for bookings that already exist
- the smallest version that is useful
- 3 to 6 small steps, each one safe to release alone

Wait for my OK before any code.
```

How one feature moves through all the steps:

**Example**

```
1 requirement   price per person per night? can it be cancelled?
2 use cases     guest changes dates after adding breakfast
3 data          new table booking_extras, old bookings unchanged
4 security      price comes from the server, not the browser
5 release A     table only          (nobody sees anything)
6 release B     API + tests         (flag OFF)
7 release C     screen + email      (flag ON for staff)
8 release D     10%, then everyone
9 after 2 weeks do guests use it? keep, change or remove
10 cleanup      delete the flag and the old code
```

#### A human must check
- Did a real guest or staff member ask for this?
- Do old bookings still open, print and cancel correctly?
- Can you turn it off in one minute?
- Does the old test suite pass without changes to old tests?

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| A new feature breaks an old one. | Ask for the list of affected parts first. Run all tests, not only the new ones. |
| AI builds all steps in one huge change. | Release in small steps, each one safe alone. |
| Flags and unused code stay forever. | Write the cleanup task on the first day. |

### Checklist
- Affected parts listed
- Old data still works
- Behind a flag
- Cleanup task created
- Use measured after two weeks

The full step without AI, with real code
