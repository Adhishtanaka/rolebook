## Step 12 Infrastructure

### Before AI
Someone clicked in a cloud console, or an expert wrote infrastructure code. Few people knew how it all worked.

### With AI
AI writes and explains infrastructure code. The key control is the **plan**: a list of what will be created, changed or destroyed. A person reads the plan before anything runs. AI does not hold production keys.

**Limited public information.** I found little public detail about big companies using AI to write their own infrastructure code. Most articles come from companies that sell such tools. The advice about reading the plan is general practice.

### Example: room booking app

**Example prompt**

```
Write Terraform for staging only: one small PostgreSQL
database and one app service, for about 50 users a day.

Rules: database not open to the internet, daily backup
kept 14 days, deletion protection ON, no secrets in files.

Give me the monthly cost estimate, and say how sure you are.
Then run "terraform plan" and explain it in simple words.
Do NOT run apply.
```

#### A human must check
- Search the plan for **destroy** and **replace**. If a database is there, stop.
- Is the database closed to the internet?
- Are backups stored in a different place from the database? Did you try to restore one?
- Check the price on the cloud provider's own calculator.

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| The agent has a key that can delete production. | Give it read-only or staging keys only. A person runs production changes. |
| AI builds something too large and expensive. | Give your real number of users. Set a budget alert on day one. |
| AI uses old option names. | Give it the current official documentation and run the validate command. |

### Checklist
- AI has no production keys
- Plan read before apply
- Deletion protection on
- Restore tested
- Budget alert set

The full step without AI, with real code
