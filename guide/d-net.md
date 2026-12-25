## DevOps 2. Networking
**What:** the roads and gates between users, the app, the database and other systems.
**Why:** most services do not need to be on the internet. A database that nobody can reach is much harder to attack.
FIGURE: d-net-1 | Network: internet to load balancer in the public subnet, app and database in private subnets

**Only the load balancer has a public address. Each arrow is a rule. No arrow means blocked.**

| Word | Simple meaning |
|---|---|
| VPC / virtual network | Your private area in the cloud |
| Subnet | A smaller part of it. Public: reachable from outside. Private: not |
| Firewall / security group | A list of who may talk to whom, on which port |
| DNS | The phone book: name to address |
| Load balancer | Sends each request to a healthy server. HTTPS often ends here |
| VPN / private connection | A closed road to another network, for example a partner |

### Steps

1. Draw all connections: from, to, port, why.
2. Put only the load balancer in the public subnet. App and database go in private subnets.
3. Block everything. Then open only the lines from your drawing.
4. Turn on HTTPS with automatic certificates. Send HTTP to HTTPS.
5. Reach the database for repair through a session tool or VPN, not an open port.
6. Test also what must **not** work.

### Example

**infra/network.tf**

```
resource "aws_security_group" "app" {
  name   = "roombook-app"
  vpc_id = var.vpc_id
}

resource "aws_security_group" "db" {
  name   = "roombook-db"
  vpc_id = var.vpc_id
}

# The only way to the database: from the app, on port 5432.
resource "aws_vpc_security_group_ingress_rule" "db_from_app" {
  security_group_id            = aws_security_group.db.id
  referenced_security_group_id = aws_security_group.app.id
  from_port                    = 5432
  to_port                      = 5432
  ip_protocol                  = "tcp"
}
```

On one simple server, Nginx can be the public door:

**/etc/nginx/conf.d/roombook.conf**

```
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;

upstream roombook {
  server 10.0.1.11:3000 max_fails=3 fail_timeout=10s;
  server 10.0.1.12:3000 max_fails=3 fail_timeout=10s;
}

server {
  listen 80;
  server_name roombook.example;
  return 301 https://$host$request_uri;
}

server {
  listen 443 ssl;
  server_name roombook.example;
  ssl_certificate     /etc/letsencrypt/live/roombook.example/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/roombook.example/privkey.pem;

  location / {
    limit_req zone=api burst=20 nodelay;
    proxy_pass http://roombook;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto https;
    proxy_read_timeout 15s;
  }
}
```

### "It cannot connect". Check in this order

**Shell**

```
dig +short db.internal.roombook.example      # 1. DNS: do we get an address?
nc -vz db.internal.roombook.example 5432     # 2. Firewall: is the port open from HERE?
psql "$DATABASE_URL" -c 'select 1'           # 3. Login: user, password, database name
curl -sv https://roombook.example/healthz    # 4. HTTPS: is the certificate good?
```

"Timeout" usually means a firewall or a wrong route. "Connection refused" usually means that the server is there, but nothing listens on the port.

### Problems and fixes

| Problem | Fix |
|---|---|
| The database has a public address "for a short test" | Private subnet, and a rule or scan that finds public databases |
| A rule allows 0.0.0.0/0 on every port | Only port 443 on the load balancer is open to all |
| The app does not see the real user address behind the load balancer | Trust X-Forwarded-For only from your own load balancer |
| The certificate ended | Automatic renewal, and an alert 21 days before |

### Done when
- The drawing and the rules are the same
- From your home, the database port does not answer
- HTTP goes to HTTPS

AI-STEP: ai-d-net
