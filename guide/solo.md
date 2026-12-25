## Order for a solo developer
You do not need all of this on day 1. Use this order for a small app.

| When | Do | Time (rough guess) |
|---|---|---|
| Before code | Problem page, 5 to 10 requirements, 2 to 3 use cases, ER diagram, one-page design | 1 to 2 days |
| First code day | Repo, strict types, lint, one test, CI, automatic deploy of "hello world" | 1 day |
| Each feature | Mini use case, failing test, code, small PR, wait, read your own diff, merge, 20 minutes of exploratory testing | Always |
| Before the first real user | Login by a known service, permission tests, backups + one restore, error tracking, uptime check, one-command rollback | 2 to 3 days |
| With the first 100 users | Dashboard, 2 or 3 alerts, staging, simple flags | Step by step |
| With money or a team | SLOs, canary, IaC, load tests, security scans at night, runbooks, incident roles, postmortems | When it hurts |

### What you can skip in a small app

| Skip | Use this | Add it when |
|---|---|---|
| Kubernetes | A platform that runs one container | You have many services or a platform team |
| Microservices | One app with clear folders | Teams block each other |
| Canary | Rolling deploy + fast rollback | You have enough traffic to compare |
| Flag service | One table or one setting | You have many flags or non-developers use them |
| Full tracing | JSON logs with a request id | You have 3 or more services |
| Terraform for everything | A page with your settings and steps | You need the setup a second time |
| Meetings for review | Wait one day + a checklist | A second person joins |
| Long test plan | 5 lines: risks, test types, finish rule | Someone else tests |
| UAT with sign-off | Watch 2 real users do one task | You have a customer who must accept |

### Never skip, even alone
- Database constraints for "must never happen" rules
- Input checks and permission checks on the server
- Tests for money, dates and permissions
- A test for each bug you fix
- A smoke test after each deploy
- CI before merge
- Backups, and one real restore
- A way back for each release
- No secrets in Git
- An alert that tells you when the app is down

AI-STEP: ai-plan
