## QA 12. Performance tests
**What:** measure speed and limits with many users.
**When:** every week, and before a big release or campaign. Not on each PR. **Who:** developer, with someone who runs the system.

| Type | Question | RoomBook example |
|---|---|---|
| Load | Is it fast with normal traffic? | 100 users for 5 minutes |
| Stress | Where does it break, and how? | Add users until errors start |
| Spike | What if everybody comes at once? | From 10 to 500 users in 10 seconds |
| Soak | Does it get slow after hours? | 50 users for 4 hours. Finds memory leaks |

### How to add it

1. Take the number from the requirement: NFR-1, 95% under 300 ms with 100 users.
2. Fill staging with a realistic amount of data.
3. Write a k6 script with **thresholds**, so it can pass or fail by itself. The load test is in stage 12.
4. Run it from the pipeline once a week, and save the result to see the trend.
5. Never test a payment provider or production without permission.

### Example: spike test

**load/spike.js**

```
import http from 'k6/http';

export const options = {
  stages: [
    { duration: '1m', target: 10 },
    { duration: '10s', target: 500 },   // a newspaper wrote about us
    { duration: '2m', target: 500 },
    { duration: '1m', target: 10 },     // does it become healthy again?
  ],
  thresholds: { http_req_failed: ['rate<0.05'] },
};
export default function () {
  http.get(`${__ENV.BASE_URL}/v1/rooms?from=2027-05-01&to=2027-05-03&guests=2`);
}
```

If search is slow, ask the database why:

**SQL**

```
EXPLAIN (ANALYZE, BUFFERS)
SELECT r.id FROM rooms r
WHERE r.capacity >= 2 AND NOT EXISTS (
  SELECT 1 FROM bookings b
  WHERE b.room_id = r.id AND b.status IN ('pending', 'confirmed')
    AND b.check_in < '2027-05-03' AND b.check_out > '2027-05-01');
```

"Seq Scan" on a large table inside a loop is often the reason. Add an index, then measure again.

### Problems and fixes

| Problem | Fix |
|---|---|
| Fast with 10 rows, slow with 1 million | Test with realistic data |
| You measured your own laptop or Wi-Fi | Run the load from a server near staging |
| Only the average is reported | Look at p95 and p99 |
| Nobody knows if it got worse | Save each weekly result and compare |

### Done when
- The speed requirement has an automatic pass or fail
- You know the number of users where it breaks
- After a spike the app becomes normal again by itself

AI-STEP: ai-qa-perf
