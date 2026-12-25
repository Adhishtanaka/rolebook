## QA 16. Test environments
**What:** where each test runs. The video shows the usual road: your machine, then dev, sometimes int and test, then staging, then prod. Not every company has all of them. A small team can start with three.

| Environment | Tests that run here | Data | Payment | Who breaks it |
|---|---|---|---|---|
| Local | Unit, integration | Own test data | Fake | Only you |
| CI | Unit, integration, API, E2E, scans | Empty database for each run | Fake | Nobody, it is new each time |
| Preview (one for each PR) | Product owner and QA look early | Seed | Fake | Only this PR |
| Staging | Smoke, sanity, full regression, exploratory, UAT, load | Seed, large | Test mode | Everybody, so agree on times |
| Production | Smoke, canary, monitoring | Real | Live | Nobody should |

### How to add it

1. Add staging first. It gets the same image and the same migrations as production (stage 18).
2. Show version and environment name at the bottom of each page.
3. During UAT or a load test, **freeze** staging: no other deploys. Write it in the team channel.
4. Later, add a preview for each PR if your host can do it.

### Problems and fixes

| Problem | Fix |
|---|---|
| "It works on staging" but production fails | Compare settings, data size and versions. Write the differences in a list |
| Two people test on staging at the same time and disturb each other | A calendar, or previews |
| Staging is broken for days | It needs an owner. Broken staging is as serious as red main |

### Done when
- Each test type has a home
- Everybody can see which version is where
- Staging has an owner

AI-STEP: ai-qa-env
