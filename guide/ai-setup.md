## Step 7 Project setup and standards

### Before AI
Rules lived in people's heads or in an old wiki. New developers learned by making mistakes.

### With AI
Rules are written in the repository, in a short file that people and AI both read (for example `AGENTS.md` or `CLAUDE.md`). Rules that a tool can check go into the tool, not into the text.

### Example: room booking app

**Example file**

```
# AGENTS.md  (keep it short)

## Commands
- Install: npm ci
- Test one file: npm test -- path/to/file
- Before you finish: npm run lint && npm test

## Rules you cannot guess
- Dates of stay are plain dates, never timestamps.
- Money is in cents, as a whole number.
- Never edit a migration that is already merged.

## Never do
- No production access. No new package without asking.
```

#### A human must check
- Run every command in the file yourself. Do they work on a clean computer?
- Can a linter, type checker or test enforce the rule? Then move it there.
- Is the file still true? Check it once a month.

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| A long AI-made file with an overview of the project. One study found that such files did not generally improve success and raised cost by over 20% (see evidence). | Write only what AI cannot learn from the code: special commands and unusual rules. |
| Rules are text only, so AI sometimes ignores them. | Add automatic checks: format, lint, types, tests. |
| AI adds packages that are not needed, or that do not exist. | Approve each new package. Check its name, owner and age. |

### Checklist
- Short instruction file
- Lint, types and tests run with one command
- Lock file saved in git
- New packages need approval

The full step without AI, with real code
