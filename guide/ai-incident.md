## Step 14 Incident response

### Before AI
A person woke up, opened many dashboards, asked “what changed?” and searched logs under stress.

### With AI
AI collects logs, recent changes and similar old incidents, and suggests causes. A person chooses the action. First stop the harm for users, then find the cause.

### Example: room booking app

**Example prompt**

```
Bookings fail since about 14:05. You have READ-ONLY access
to logs, metrics and the git history.

1. What changed between 13:30 and 14:10?
2. Give at most 3 possible causes. For each: evidence for,
   evidence against, and one quick check.
3. Suggest the safest way to stop the harm NOW
   (rollback, flag off, restart).

Do not change anything. Say "I do not know" if needed.
```

#### A human must check
- Is the evidence real? Open the log line yourself.
- Can you undo the action?
- After it is over: write what happened, why, and one or two changes that stop it next time.

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| AI gives a confident but wrong cause, and you lose an hour. | Ask for evidence against each idea. Do the quick check first. |
| The agent “fixes” production and makes it worse. | Read-only access. A person runs the command. |
| AI writes the whole report and nobody learns. | AI can draft the timeline. You write the cause and the lessons. |

### Checklist
- Rollback before deep analysis
- AI is read-only
- Evidence checked
- Follow-up work has a date

The full step without AI, with real code
