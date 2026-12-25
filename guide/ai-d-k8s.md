### 5. Containers and orchestration
**AI helps:** AI writes a Dockerfile and manifests, and explains events like OOMKilled.
**Typical trap:** AI gives a full cluster for one small app.

**Example prompt**

```
This container restarts every few minutes. Here are "describe" and
the logs of the last run. Give the 2 most likely causes, the line
that supports each, and one safe command to check it.
Read-only commands only.
```

**A human must check:** Do you need Kubernetes at all? Are the health checks and memory limits from real numbers?
The full step, with code
