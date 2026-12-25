## How the stages run again
When the app is live, you do not stop using the stages. You go around the loop again, but **smaller**. The size of the change decides how much of each stage you need.

| Stage | Bug fix | New feature | Migration |
|---|---|---|---|
| Requirements | Usually no change. Sometimes a rule was missing: add it | New IDs | Usually no change. The behaviour must stay the same |
| Use cases | Add the missing "what if" | New or changed use case | No change |
| ER / data | Rarely. Maybe a new constraint | Often | **Main work** |
| Design doc | Only for a big fix | Yes, 1 to 2 pages | Yes, with a step plan and a way back |
| API contract | No | Add only | New version if something is removed |
| Threat check | If it is a security bug | Yes | Yes, if data moves |
| Tests | One new test that failed before the fix | New tests at all levels | Tests with old **and** new shape |
| CI / build | The same pipeline | The same pipeline | The same, plus migration jobs |
| Release | Canary, fast | Flag, slow growth | Many small deploys |
| Monitoring | Watch the number that was bad | New metrics | Compare old and new data |
| Postmortem | If users were hurt | Short look back | Short look back |

**Main rule.** There is no secret second road for "quick" changes. A hotfix uses the same pipeline, only with a smaller change and faster review.
