---
name: 17-containers
description: "Step 17 of the Role Book, Containers: delivers Dockerfile."
---

# 17. Containers

## Who
- Leads: agent `rolebook:devops-engineer`
- Helps: `rolebook:developer`, `rolebook:security`

- DevOps engineer (leads): Set base images, health checks and limits.
- Developer: Write the Dockerfile and keep it working locally.
- Security (shared): Update base images when holes are found.

## Input, and who to ask
- application code: Developer
- runtime needs: Tech lead

In a factory run, you ask the user.
Fed by: nothing
Feeds: nothing

## Who decides what
- DevOps engineer: base image and limits
- Developer: what the app needs

## Think about
- Does it run as root?
- How big is it?
- Does it stop cleanly?

## Deliverable: Dockerfile
- [ ] Dockerfile
- [ ] health check
- [ ] limits

Accepted when: Image runs the same everywhere, not as root

Example: A small Node image for the API.

Usual files: `Dockerfile`

## Read
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/running.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s17.md
- ${CLAUDE_PLUGIN_ROOT}/guide/d-k8s.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-infra.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-d-k8s.md

## In a factory run
The step id is `container`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context container
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate container decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate container review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Build and artifacts (step `artifact`, skill `rolebook:16-build-and-artifacts`)
