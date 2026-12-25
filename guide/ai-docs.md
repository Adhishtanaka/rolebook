## Step 18 Documentation and maintenance

### Before AI
Documents were written once and became wrong. Important knowledge left when a person left.

### With AI
AI can write a first draft from the code and check if documents still match it. Documentation is now more important, because AI reads it too. People add the part that code cannot show: why.

### Example: room booking app

**Example prompt**

```
Monthly maintenance. Report only, change nothing.

1. Compare README and docs/ with the code. List every
   sentence that is now wrong, with the file and line.
2. List packages with known security problems, and packages
   we do not use.
3. List flags older than 60 days and CLEANUP notes.
4. Suggest the 3 most useful small tasks for this month,
   each under 2 hours.
```

#### A human must check
- Follow the README on a clean computer. Does it work?
- Is the reason for big decisions written down by a person?
- Update packages one by one, with tests between.

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| Long AI documents that repeat the code. | Write how to run it, unusual rules, and why. Delete the rest. |
| Old documents give wrong facts to AI, and the mistake spreads. | Change the document in the same pull request as the code. |
| AI updates all packages at once. | One major update for each pull request. |

### Checklist
- README tested on a clean computer
- Decisions and reasons written
- Security updates each month
- Old flags and code removed

The full step without AI, with real code
