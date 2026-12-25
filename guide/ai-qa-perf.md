### 12. Performance tests
**AI helps:** AI writes the k6 script and explains a slow query plan.
**Typical trap:** AI adds five indexes. Reading is faster, and every booking is slower.

**Example prompt**

```
Here is EXPLAIN (ANALYZE, BUFFERS) for our search query.
Explain in simple words where the time goes. Suggest ONE change,
what it costs for writes, and how I measure if it helped.
```

**A human must check:** Is the traffic realistic? Measure before and after the index that AI suggests.
The full step, with code
