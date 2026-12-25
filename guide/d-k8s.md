## DevOps 4. Orchestration
**What:** Docker packs the app. An orchestrator runs many containers on many machines: it starts them, restarts them, updates them and adds more when needed. Kubernetes is the best-known one.
**When do you need it?** Not at the start. Look at the first line of this table that fits you:

| Your situation | Use |
|---|---|
| 1 app, small team | A platform service or one VM with Docker |
| A few services, one cloud | A managed container service |
| Many services and teams, or the company already has it | Kubernetes, managed by the cloud |

### Example: RoomBook on Kubernetes

**k8s/api.yaml**

```
apiVersion: apps/v1
kind: Deployment
metadata:
  name: roombook-api
spec:
  replicas: 3
  selector:
    matchLabels: { app: roombook-api }
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxUnavailable: 0, maxSurge: 1 }   # start a new one before an old one stops
  template:
    metadata:
      labels: { app: roombook-api }
    spec:
      securityContext: { runAsNonRoot: true, runAsUser: 1000 }
      containers:
        - name: api
          image: ghcr.io/acme/roombook:9f3c2ab
          ports: [{ containerPort: 3000 }]
          envFrom: [{ secretRef: { name: roombook-env } }]
          resources:
            requests: { cpu: 100m, memory: 256Mi }
            limits: { memory: 512Mi }
          readinessProbe:                      # may this container get users?
            httpGet: { path: /readyz, port: 3000 }
            periodSeconds: 5
          livenessProbe:                       # is the process stuck? then restart it
            httpGet: { path: /healthz, port: 3000 }
            periodSeconds: 10
            failureThreshold: 6
          lifecycle:
            preStop: { sleep: { seconds: 5 } } # let the load balancer stop sending users first
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: roombook-api
spec:
  minAvailable: 2
  selector:
    matchLabels: { app: roombook-api }
```

**Shell**

```
kubectl diff -f k8s/api.yaml                       # what will change?
kubectl apply -f k8s/api.yaml
kubectl rollout status deployment/roombook-api     # waits until the new version is ready
kubectl rollout undo deployment/roombook-api       # rollback
```

### A container restarts again and again. What now?

1. `kubectl describe pod <name>`: read the events at the end.
2. `kubectl logs <name> --previous`: the last words of the dead container.
3. "OOMKilled"? It used too much memory. Find the leak or raise the limit.
4. "ImagePullBackOff"? Wrong image name or no permission for the registry.
5. Did it start with a new version? `rollout undo` first, study later.

### Problems and fixes

| Problem | Fix |
|---|---|
| Kubernetes for one small app. The team works more on the cluster than on the product | Use a managed container service |
| No readiness check: users get errors in each deploy | Add /readyz |
| Migrations run in each container at start | One separate Job before the rollout (stage 21) |
| No memory request: one hungry container hurts its neighbours | Set requests and limits, then correct them with real numbers |

### Done when
- You can say why you need an orchestrator, or why not
- A rollout under load has no errors
- You did one rollback

AI-STEP: ai-d-k8s
