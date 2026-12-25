### 7. Release and approval
**AI helps:** AI writes the release note from the merged changes and points to risky ones.
**Typical trap:** The release note says what the ticket planned, not what was merged.

**Example prompt**

```
Write release notes from the merged pull requests between these two
versions. Groups: new, fixed, changed, database. For each risky
change, write how to undo it. Do not include anything that is not
in the diff.
```

**A human must check:** A person approves. The steps are fixed scripts. The rollback was tried.
The full step, with code
