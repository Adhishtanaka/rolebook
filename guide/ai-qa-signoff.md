### 18. Release sign-off
**AI helps:** AI collects the results and writes a draft of the release sheet with links.
**Typical trap:** A summary says “all good”, but the night run did not start.

**Example prompt**

```
Fill the sign-off sheet for version 7ac91fe. Each line needs a
link to the result FOR THIS VERSION. No link? Write "NOT TESTED".
Do not write go or no go. I decide.
```

**A human must check:** A named person opens the links and says go. “Not tested” is never “passed”.
The full step, with code

### Checklist
- Expected results come from requirements
- Writer and reviewer are not the same chat
- Each new test was seen red
- Changes to old tests were approved by a person
- A person explored the feature for one hour
- A named person said go
