# Architecture Baseline

## Chosen architecture

A modular monolith is used for the initial product. One Next.js deployment contains public pages, user dashboard, Admin Panel, Super Admin Panel, server routes, and module services. PostgreSQL is the system of record.

## Why this approach

- Transactions across appointments, orders, courses, and payments are simpler.
- One team can develop and deploy it without distributed-system overhead.
- Authorization and audit rules can be shared consistently.
- Modules can be extracted later only when real load or team boundaries justify it.

## Runtime

```text
Browser
  -> Reverse proxy / TLS
    -> Next.js application
      -> PostgreSQL
      -> Private file storage (later phase)
      -> External SMS, WhatsApp, and payment providers (later phase)
```

## Local development

Recommended:

- PostgreSQL in Docker
- Next.js on the host for fast hot reload

Optional full-container mode is available through the `full` Docker Compose profile.

## Production starting point

- One VPS
- Docker Compose
- Reverse proxy
- Application container
- PostgreSQL container or managed PostgreSQL
- Persistent volumes
- Off-server backups
- Monitoring and log retention

## Scaling path

1. Increase VPS resources.
2. Move PostgreSQL to a managed or dedicated database.
3. Add Redis and background workers when automation is implemented.
4. Run multiple stateless application replicas behind a load balancer.
5. Consider Kubernetes only after multi-node orchestration is a demonstrated need.
