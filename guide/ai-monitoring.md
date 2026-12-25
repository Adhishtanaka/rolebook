## Step 13 Monitoring

### Before AI
People made dashboards and fixed limits by hand (“alert if CPU is over 80%”). Many alerts were noise.

### With AI
AI helps to choose what to measure, writes queries, groups alerts and finds unusual patterns. You still define what “healthy” means for users.

### Example: room booking app

**Example prompt**

```
Our app: guests search, hold a room, pay, get an email.
Suggest at most 5 alerts that mean "guests cannot book".

For each: what we measure, the limit, why a person must
act at night, and the first thing to check.
Do not suggest alerts for CPU or memory alone.

Then write the log line for a failed payment. It must have
a booking ID. It must NOT have names, emails or card data.
```

#### A human must check
- Would you wake up at 3 a.m. for this alert? If not, make it a daily report.
- Cause a failure in staging. Did the alert arrive?
- Look at real logs. Is there any personal data?

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| AI makes 40 alerts, and you ignore all of them. | Start with three to five alerts about the user's journey. |
| The alert has never been tested. | Test it on past data, or cause a safe failure. |
| Logs with personal data are pasted into a chat. | Remove personal data when you write the log, not later. |

### Checklist
- Success rate of bookings measured
- Five alerts or fewer
- Each alert tested
- No personal data in logs

The full step without AI, with real code
