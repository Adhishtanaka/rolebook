## Final checklist

### Before you write code
- Problem in one sentence, success in numbers
- Requirements have IDs, units and a check
- Use cases have "what if" lines
- ER diagram with database rules
- Design doc with options, failures and a way back
- Threat table, high risks solved
- Someone tried to break the design

### Before you merge
- Small PR, one purpose
- New tests, seen red once
- A fixed bug has a test with its number
- Error cases and "not allowed" cases are tested
- Types, lint and all old tests are green
- Docs, OpenAPI and ER diagram are updated

### Before you release
- The same image was tested on staging
- Smoke, sanity and full regression are green
- Exploratory session and UAT are done, if it is a new feature
- Known bugs are accepted in writing
- The migration works with the old app version
- You know the rollback command and the limits
- New metrics and alerts are ready
- The risky part is behind a flag
- Security scan has no open critical finding

### After you release
- Every server reports the new version
- Errors, speed and business numbers are normal
- You tried the main path yourself

### Every month (DevOps)
- One restore drill
- The 5 largest costs checked
- Access list checked, people who left are removed
- Alerts that nobody needed are changed or deleted
- Runbooks for new alerts are written

### Bug
- Severity and one owner
- Damage stopped first
- Reproduced, red test, root cause, small fix
- Released and checked in production
- Old data repaired
- Stronger net for this type of bug

### Feature
- Requirement, use case, ER, design, API check
- Additive migration first, code behind a flag
- Slow rollout with stop rules
- Success number checked, flag deleted

### Migration
- Plan with an undo for each step
- Old and new work together
- Practised with realistic size
- Copy, compare, switch, wait, delete
- Backup before the step with no way back
