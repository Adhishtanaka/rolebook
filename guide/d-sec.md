## DevOps 5. Security in the pipeline (DevSecOps)
**What:** security checks run on every change, not one time before the launch.
**Why:** a hole found in a PR is a small fix. The same hole found by an attacker is an incident.

| Check | Finds | Tool example | When |
|---|---|---|---|
| Secret scan | Passwords in Git | Gitleaks | Every PR |
| Code scan (SAST) | Dangerous code patterns | CodeQL, Semgrep | Every PR |
| Dependency scan (SCA) | Libraries with known holes | `npm audit`, Dependabot | Every PR + every night |
| Container scan | Old system packages in the image | Trivy | After the build + every night |
| Parts list (SBOM) | Nothing by itself. Answers "do we use library X?" in minutes | `npm sbom` | Every build |
| Running app scan (DAST) | Missing headers, open pages | OWASP ZAP | Weekly, on staging |

Why every night too? Your code did not change, but yesterday somebody found a new hole in a library.

### Example

**.github/workflows/security.yml**

```
name: security
on:
  pull_request:
  schedule:
    - cron: '0 3 * * *'
permissions:
  contents: read
jobs:
  scan:
    runs-on: ubuntu-24.04
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v7
        with: { fetch-depth: 0 }     # the secret scan reads the history
      - uses: actions/setup-node@v7
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci --ignore-scripts
      - name: Secrets
        run: docker run --rm -v "$PWD:/repo" ghcr.io/gitleaks/gitleaks:v8.30.1 git /repo --redact
      - name: Dependencies
        run: npm audit --omit=dev --audit-level=high
      - name: Parts list
        run: npm sbom --omit=dev --sbom-format=cyclonedx > sbom.json
      - run: docker build -t roombook:scan .
      - name: Container
        # another company's action: fixed to a commit, not to a tag
        uses: aquasecurity/trivy-action@ed142fd0673e97e23eac54620cfb913e5ce36c25 # v0.36.0
        with:
          image-ref: roombook:scan
          severity: HIGH,CRITICAL
          ignore-unfixed: true
          exit-code: '1'
      - uses: actions/upload-artifact@v7
        with: { name: sbom, path: sbom.json }
```

### A check is red. What happens?
Agree on this **before** the first red check:

| Finding | Rule |
|---|---|
| Secret in Git | Stop. Change the secret now. Then clean up |
| Critical, a fix exists, we use this code | Block the merge. Fix today |
| High, a fix exists | Fix within 7 days |
| No fix exists | Is the dangerous part used? Protect it another way, write it down, look again in 14 days |
| False alarm | Ignore it in a file in Git, with a reason and an end date |

### Problems and fixes

| Problem | Fix |
|---|---|
| 300 findings on the first day, and the team turns the tool off | First block only new and critical ones. Clean the old ones step by step |
| The scan says OK, so "we are secure" | Tools find known patterns. They do not know your business rules. Keep the permission tests |
| The pipeline itself has too many rights | `permissions: contents: read`, pinned actions, and no secrets for PRs from strangers |

### Done when
- Red rules are written and everybody knows them
- The scan also runs at night
- You can answer "do we use library X?" in 5 minutes

AI-STEP: ai-d-sec
