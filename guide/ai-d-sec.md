### 6. Security in the pipeline
**AI helps:** AI explains a finding: is the dangerous code used in our app? It writes the upgrade change.
**Typical trap:** AI closes 40 findings as “false alarm”.

**Example prompt**

```
The scan found this problem in package X. Show if our code calls
the dangerous part (file and line). Then suggest: update, remove,
or protect. Do not add it to the ignore file.
```

**A human must check:** The decision to ignore a finding, with a reason and an end date. A new package that AI suggests: does it really exist, and is it the correct one?
The full step, with code
