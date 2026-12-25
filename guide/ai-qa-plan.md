### 1. Test plan
**AI helps:** AI reads the requirement and lists risks, missing answers and test types in minutes.
**Typical trap:** A long plan where everything is important. Limit it to one page.

**Example prompt**

```
Read docs/requirements.md (REQ-12 to REQ-15).
Write a one-page test plan for "cancel a booking":
risks in order, test type for each risk, what we skip and why,
start rule, finish rule. List questions you cannot answer.
```

**A human must check:** The order of the risks. AI does not know that your hotel lost money on refunds last year. You decide what is not tested.
The full step, with code
