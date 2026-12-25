## QA 7. Smoke tests
**What:** 3 to 10 very quick checks after a deploy: is it alive?
The name is from hardware: switch it on, and see if smoke comes out.
**When:** after **every** deploy, on staging and on production. **Who:** the pipeline.

### How to add it

1. One small script. It must finish in about 1 minute.
2. It must be safe in production: read only, no real bookings.
3. Check that the **new version** is running. If not, you test the old one.
4. If it fails, the pipeline rolls back.

### Example

**scripts/smoke.sh**

```
#!/usr/bin/env bash
# Use: smoke.sh https://staging.roombook.example <commit sha>
set -euo pipefail
base=$1; want=$2

status() { curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$@" || true; }
check() {
  if [ "$2" = "$3" ]; then echo "ok    $1"; else echo "FAIL  $1: got '$2', want '$3'"; exit 1; fi
}

check "new version is live"  "$(curl -s --max-time 10 "$base/healthz" | jq -r .version)" "$want"
check "search answers"       "$(status "$base/v1/rooms?from=2027-05-01&to=2027-05-03&guests=2")" 200
check "bad input is refused" "$(status "$base/v1/rooms?from=hello")" 400
check "booking needs login"  "$(status -X POST "$base/v1/bookings")" 401
```

**Output**

```
ok    new version is live
ok    search answers
ok    bad input is refused
ok    booking needs login
```

**From the video:** a good deploy is a health check, then smoke tests, then watching the metrics. "Deploy finished" is not the same as "the app is healthy".

### Problems and fixes

| Problem | Fix |
|---|---|
| Smoke test has 80 checks and takes 20 minutes | Keep the most important. The others belong to regression |
| It makes a real booking in production | Read only, or a special test room that hosts and reports ignore |
| All green, but the old version is still running | Check the version first |

### Done when
- Runs after each deploy without a person
- Takes about 1 minute
- Red means automatic rollback

AI-STEP: ai-qa-smoke
