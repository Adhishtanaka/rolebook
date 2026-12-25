## DevOps 8. Cost
**What:** know what you pay for, and stop paying for what you do not use. Often called FinOps.
**Why:** in the cloud it is easy to start things and easy to forget them.

### Steps

1. Put labels (tags) on everything: `app`, `env`, `owner`.
2. Look at the bill 15 minutes each month: the 5 largest lines, and what grew.
3. Turn off dev and staging at night and at weekends if nobody uses them.
4. Choose sizes from measured use, not from fear. Check again after a load test.
5. Delete old images, disks, snapshots and logs with automatic rules.
6. Before a new feature, ask: what will this cost with 10 times more users?
**You produce:** a budget, tags and a short monthly note.

### Example

**infra/tags.tf**

```
provider "aws" {
  region = "eu-west-2"
  default_tags {
    tags = { app = "roombook", env = var.env, owner = "team-booking" }
  }
}
```

| Common waste | How to find it | Fix |
|---|---|---|
| Staging runs all night | Same cost at 03:00 as at 15:00 | A timer: off at 20:00, on at 07:00 |
| Database is 4 times too large | CPU under 10% all month | One size smaller, then measure p95 again |
| Logs kept forever | Log storage grows each month | 30 days. Errors 1 year if the law needs it |
| Preview servers of closed PRs | Tag `pr` with no open PR | Delete when the PR closes |
| Old disks without a server | "Unattached" in the disk list | Snapshot, wait 2 weeks, delete |

### Problems and fixes

| Problem | Fix |
|---|---|
| The bill is 5 times higher and you see it after a month | Budget alert on the forecast, not only on the real cost |
| Saving money on backups or the second database copy | First look at waste. Do not save on recovery |
| Nobody knows whose server it is | No tag, no deploy: check it in the pipeline |

### Done when
- Everything has an owner tag
- You know your 5 largest costs
- Old things are deleted automatically

AI-STEP: ai-d-cost
