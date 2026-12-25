## Step 6 Security and threat modelling

### Before AI
A security expert joined late, or not at all. In big companies the queue for a review could be weeks long.

### With AI
AI can read your design and list possible attacks early, often using a method called STRIDE. AI also finds and fixes some weak code. An expert, or you, must check what is real.

### Example: room booking app

**Example prompt**

```
Read docs/design/ and src/api/bookings.
Make a threat model with STRIDE for the booking and
payment flow.

Table: threat | how an attacker does it, step by step |
what we have now (file and line) | smallest fix | how bad

Include: guest A opens guest B's booking by changing the
number in the URL, price changed in the browser, fake
payment webhook, staff account stolen.

If you are not sure that a problem is real, say "not sure".
```

#### A human must check
- Log in as guest A and try to open guest B's booking. Do it by hand.
- Is the price always calculated on the server?
- Does the payment webhook check the signature?
- Are there any secrets in the code or in your AI chat?

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| AI writes code that works but is not safe. In Veracode's 2026 test, about 44% of AI coding tasks had a known weakness (see evidence). | Run a security scanner and a dependency check on every change. |
| A long list of false alarms hides the real problem. | Ask for exact attack steps. No steps means low priority. |
| Hidden text in a web page or issue tells your agent to do something bad (prompt injection). | Do not give one agent all three: private data, untrusted text, and a way to send data out. |

### Checklist
- Access control tested by hand
- Prices and rules checked on the server
- Scanner runs on each change
- No secrets shared with AI

The full step without AI, with real code
