## Step 1 Problem and requirements

### Before AI
A product owner talked to users, wrote a long document and sent it to many people. Missing points were often found weeks later, during coding or testing.

### With AI
You give AI your rough notes. AI asks questions, finds gaps and writes a first draft. You answer, decide and cut. The final text goes into the repository so that later AI sessions can read it.

### Example: room booking app

**Example prompt**

```
I want to build a room booking app for one small hotel
with 12 rooms. Guests book online. Staff manage rooms.

Do not write code. Do not write the requirements yet.
First ask me the 10 most important questions, one by one.
Ask about: users, money, cancellation, time zones, legal
rules, and what is NOT in version 1.

After my answers, write docs/requirements.md with:
- the problem in 3 sentences
- must have / later / not doing
- how we will measure success
- a list of assumptions I did not confirm
```

#### A human must check
- Is each “must have” something a real guest or staff member asked for?
- Did AI invent a fact, such as “most guests pay on arrival”? Remove it or ask a real user.
- Is the “not doing” list clear?
- Read the assumptions list first. The danger is usually there.

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| AI agrees with every idea and adds many features. | Tell it to list reasons not to build each feature. Limit version 1 to a fixed number of must-haves. |
| The document looks professional, so nobody questions it. | Talk to at least three real users. AI cannot do this for you. |
| AI invents user research or market numbers. | Ask for a source for every number. No source means delete it. |

### Checklist
- Three real users interviewed
- Open questions answered by a person
- Assumptions listed and checked
- “Not doing” list written

The full step without AI, with real code
