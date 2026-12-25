## The DevOps map: 10 areas
**What:** DevOps means that the people who build the software and the people who run it work together, for the whole life of the software. It is a way of working, not only a job title or a list of tools.
**Why:** without it, the code is finished but there is no place to run it, no safe way to release it, and nobody sees when it breaks.
FIGURE: devops-1 | The ten areas of DevOps

**The 10 areas. Each one answers a question. Learn the question first, then a tool.**

| Area | Question it answers | RoomBook uses | Read |
|---|---|---|---|
| 1. Infrastructure | Where does it run? | One cloud account for each environment, Terraform | Landing zone, IaC |
| 2. Networking | Who can reach what? | Private database, one public door | Networking |
| 3. Source control and configuration | What changed, and which settings are used where? | Git, settings from the environment | Git, Configuration |
| 4. CI and testing | Does the change work? | GitHub Actions | CI, QA map |
| 5. Packages and artifacts | What exactly did we build? | One image for each commit | Build |
| 6. Containers and orchestration | How does it run the same everywhere? | Docker, a managed container service | Containers, Orchestration |
| 7. Security | Who may do what, and is it safe? | Scans in the pipeline, few permissions | Secrets, DevSecOps |
| 8. Release and deployment | How does a new version reach users? | Staging, approval, canary | CD, Rollback |
| 9. Monitoring and incidents | Is it healthy, and who acts? | Metrics, alerts, runbooks | Monitoring, Jobs and runbooks |
| 10. Reliability, recovery and cost | Can we recover, and can we pay for it? | SLO, restore drills, budget | SLOs, Backups, Cost |

**Source.** This map of 10 areas follows the video "I Wish Someone Explained DevOps to Me Like This" by Cloud X Berry. The video explains the ideas with a loan system for a bank. The RoomBook examples, commands and config files are ours.

### If you start from zero, use this order

1. Git and CI. 2. One image. 3. One cloud account with a budget alert. 4. Staging and production from code. 5. Automatic deploy with rollback. 6. Backups and one restore. 7. A few alerts and runbooks. 8. The rest when you need it.

AI-STEP: ai-devops
