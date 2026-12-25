## DevOps 1. Landing zone: accounts and access
**What:** the prepared ground before the app moves in: cloud accounts, access rules, a basic network, central logs and safety rules. The video compares it to preparing a new building.
**Why:** if everything is in one account, one mistake in a test can delete production.

### Steps

1. Decide **where** it runs: your own servers, a cloud, or both. Look at cost, law (where may the data live?), existing systems and what your team knows.
2. Make separate accounts or projects: `roombook-dev`, `roombook-staging`, `roombook-prod`.
3. Protect the main (root) login with strong two-step login, and do not use it for daily work.
4. Give access by role. Developers: write in dev, read in staging. Production changes only by the pipeline.
5. Send the audit log (who did what) to a separate place that normal admins cannot delete.
6. Set a budget alert on day 1.
7. Choose one or two regions and block the others.
**You produce:** accounts, a role table, and an `infra/foundation/` folder.

### Example

| Role | dev | staging | production |
|---|---|---|---|
| Developer | Write | Read, see logs | See dashboards. No customer data |
| Pipeline | Write | Write | Write, only from the main branch |
| On-call person | Write | Write | More rights for 1 hour, with a reason, saved in the log |
| Finance | Cost page | Cost page | Cost page |

**infra/foundation/budget.tf**

```
resource "aws_budgets_budget" "monthly" {
  name         = "roombook-monthly"
  budget_type  = "COST"
  limit_amount = "150"
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 80
    threshold_type             = "PERCENTAGE"
    notification_type          = "FORECASTED"
    subscriber_email_addresses = ["team@roombook.example"]
  }
}
```

A budget alert only sends a message. It does **not** stop the spending.
The pipeline should not have a fixed cloud password. With OIDC, GitHub proves who it is and gets a key for a short time:

**Part of deploy.yml**

```
permissions:
  id-token: write      # allows the job to ask for a short-life identity
  contents: read
steps:
  - uses: aws-actions/configure-aws-credentials@v6
    with:
      role-to-assume: arn:aws:iam::111122223333:role/roombook-prod-deploy
      aws-region: eu-west-2
```

In the cloud, allow this role only for your repo **and** the `production` environment. Without this limit, other repos or branches could use it.

### Problems and fixes

| Problem | Fix |
|---|---|
| Dev and production are in one account, and a cleanup script deletes both | Separate accounts. A key for dev cannot see production |
| Everybody is admin, "to go faster" | Roles with few rights, and short extra rights for emergencies |
| A person left the company and still has access | One central login. Check the list every 3 months |
| Small app and only one person | Two accounts (test, production), two-step login, a budget alert. That is enough |

### Done when
- Production is a separate account
- No person has permanent write access to production data
- The budget alert was tested

AI-STEP: ai-d-land
