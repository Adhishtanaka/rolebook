## Step 15 Fixing a bug

### Before AI
A developer tried to repeat the bug, guessed, added log lines and fixed it. Sometimes the same bug came back.

### With AI
AI is fast at searching code and finding where a value goes wrong. The order stays the same: repeat the bug, write a failing test, find the cause, fix, and look for the same mistake in other places.

### Example: room booking app

**Example prompt**

```
Bug: a guest in Sri Lanka books 10 to 12 January. The
email says 9 to 11 January. Staff screen shows 10 to 12.

1. Do not fix yet. Write a test that fails for this bug.
2. Follow the date from the form to the email. Show me the
   line where it becomes wrong, and why.
3. Fix the cause, not the email text.
4. Search for the same mistake in other places and list
   them. Do not fix them in this change.
```

What happens when you add a new bug by mistake? This is the normal path:

**Example**

```
bug is merged
  -> tests catch it?      yes: fix before release (cheap)
  -> alert or user finds it
  -> flag OFF or rollback (stop the harm)
  -> failing test -> find cause -> small fix -> review
  -> release -> check that old bad data is repaired
  -> ask: which check should have caught this? add it
```

#### A human must check
- Did the new test fail before the fix and pass after it?
- Is it the real cause? Here a plain date was changed to a time in another time zone.
- Did wrong data stay in the database? Guests with wrong emails need a new message.

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| AI hides the symptom: a try/catch or a special case. | Ask for the line where the value first becomes wrong. |
| AI fixes the bug and “improves” ten other things. | One bug, one change. |
| After three failed tries, AI starts to guess. | Stop. Start a new chat with the facts you know, or debug it yourself. |

### Checklist
- Bug repeated
- Failing test first
- Cause explained in one sentence
- Same mistake searched elsewhere
- Bad data repaired

The full step without AI, with real code
