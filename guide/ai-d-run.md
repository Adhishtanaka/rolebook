### 8. Jobs, monitoring and runbooks
**AI helps:** AI writes a first runbook from the alert and the code, and finds clues during an incident.
**Typical trap:** A runbook with a command that does not exist.

**Example prompt**

```
Write a runbook for the alert "oldest pending booking > 30 min".
Parts: meaning, severity, 4 checks with exact commands, how to stop
the damage, how to see that it is good, who to call.
Mark each command that you did not test.
```

**A human must check:** Do the runbook steps on staging. AI is read-only in production. A person does each action.
The full step, with code

### 9. Backup and recovery
**AI helps:** AI writes the restore script and the drill plan.
**Typical trap:** AI has the right to delete backups.

**Example prompt**

```
Write a monthly restore drill: restore the newest backup into a NEW
database, count rows, check the newest booking, print the time,
delete the drill database. Never touch the original.
```

**A human must check:** You do the restore and measure the time. Nobody can say “the backup works” without a restore.
The full step, with code
