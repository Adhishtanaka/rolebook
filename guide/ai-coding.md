## Step 8 Coding

### Before AI
A developer wrote each line, used autocomplete and searched the web for examples.

### With AI
You describe a small task, the agent writes code and runs the tests, and you review. Your work moves from typing to explaining, choosing and checking.

### Example: room booking app

**Example prompt**

```
Task: release a held room after 10 minutes.
Read docs/design/booking-hold.md first.

1. Show me a plan and the files you will change. Wait.
2. After I say OK, write one failing test.
3. Write the smallest code that passes.
4. Run lint and all tests. Show the real output.

Do not change other files. Do not weaken or delete tests.
If the design is wrong, stop and tell me.
```

#### A human must check
- Read every changed line. Can you explain each one?
- Is the change small? Under about 200 lines is easier to review.
- Did it change or delete a test to make it pass?
- What happens at the exact moment when payment succeeds and the hold ends?

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| You accept code that you do not understand. | Rule: if you cannot explain it, do not merge it. Ask AI to explain, then check the explanation in the code. |
| The task is too big and the agent changes 30 files. | One task, one behaviour, one pull request. Commit often so you can go back. |
| AI writes a new helper although one already exists. | Ask it to search for existing code first and show what it found. |

### Checklist
- Plan approved before code
- Small change
- I can explain every line
- Tests really ran

The full step without AI, with real code
