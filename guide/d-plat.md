## DevOps 9. A shared starting point
**What:** when you make a second and third app, do not copy files by hand. Keep one good template: repo, pipeline, test environment, security checks, dashboard.
**When:** at the third app, not at the first.

### Example: one pipeline for all apps

**.github/workflows/node-ci.yml (in the repo acme/pipelines)**

```
on:
  workflow_call:
    inputs:
      test-command: { type: string, default: npm test }
permissions:
  contents: read
jobs:
  check:
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npm run typecheck && npm run lint
      - run: ${{ inputs.test-command }}
```

**In each app**

```
jobs:
  ci:
    uses: acme/pipelines/.github/workflows/node-ci.yml@v2
```

### Problems and fixes

| Problem | Fix |
|---|---|
| One change in the template breaks 10 apps | Versions (v1, v2). Apps move one by one |
| The template can do everything and nobody understands it | Only what 80% of the apps need |
| Teams are forced to use it | Make the easy way the good way. Ask teams what is missing |

### Done when
- A new app is live on staging in one day
- A security fix in the template reaches all apps

AI-STEP: ai-d-plat
