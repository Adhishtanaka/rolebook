## Step 10 Code review

### Before AI
A teammate read every change. They were often busy, so changes waited. Small style comments took much of the time.

### With AI
AI reviews first, in minutes, and finds simple problems. A person looks at the important things: design, risk and business rules. Some big companies now let very low-risk changes in without a person, but only behind many checks.

### Example: room booking app

**Example prompt**

```
You did not write this code. Review the diff between main
and this branch. Read docs/use-cases.md and AGENTS.md.

Report only real problems: wrong result, security, data
loss, race condition, missing test. No style comments.

For each: file and line, exact input that breaks it, what
happens, smallest fix, how sure you are (high/medium/low).
If you find nothing serious, say "nothing serious found".
```

#### A human must check
- For each finding: is it real? Try the input.
- Read all code about money, login, permissions and deletion yourself, always.
- Does the change do what the use case says? AI often misses “correct code, wrong feature”.
- Solo developer? Wait some hours, then read your own diff again.

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| Too many comments, so people stop reading them. | Ask only for serious problems. Delete rules that create noise. |
| “AI approved it”, so nobody reads the code. | A person owns every merge. AI review is an extra check. |
| AI writes more code than you can review. | Limit open pull requests. For a solo developer, two is enough. |

### Checklist
- AI review in a fresh session
- Risky code read by a person
- Findings tested, not only accepted
- Pull request is small

The full step without AI, with real code
