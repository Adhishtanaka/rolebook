### 2. Networking
**AI helps:** AI reads the rules and explains which paths are open. It helps with “cannot connect”.
**Typical trap:** To fix a connection error, AI opens the port to the whole internet.

**Example prompt**

```
The app cannot reach the database: "connection timed out".
Here are the firewall rules and the output of dig and nc.
Find the cause step by step: DNS, route, firewall, login.
Never suggest 0.0.0.0/0. Do not change anything.
```

**A human must check:** Only the load balancer is public. Test from outside that the database port is closed.
The full step, with code
