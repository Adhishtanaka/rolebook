## Step 9 Testing

### Before AI
Developers wrote tests by hand, often at the end. When time was short, tests were cut.

### With AI
AI writes tests quickly. The new problem is quality: are they good tests? A strong check is to break the code on purpose and see if a test fails (mutation testing).

### Example: room booking app

**Example prompt**

```
Write tests for the booking rules in docs/use-cases.md.
Take the expected results from that document, NOT from the
current code. If code and document disagree, tell me.

Include: two requests for the same room at the same time
(use the real test database, no mocks).

Then prove the tests work: break the overlap rule on
purpose, show which test fails, and restore the code.
```

#### A human must check
- Does the expected result come from the rules, not from the code?
- Did you see the test fail at least once?
- Are database and payment rules tested with a real database and the payment test mode?
- Run the tests 10 times. Is the result always the same?

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| AI reads buggy code and writes a test that says the bug is correct. | Give it the use cases as the source of truth. |
| Everything is mocked, so the test proves nothing. | Use a real test database for booking rules. |
| Coverage is high but checks are weak. | Break the code on purpose. A good test must fail. |

### Checklist
- Tests come from use cases
- Each test was seen to fail
- Same-time booking tested
- No unstable tests

The full step without AI, with real code
