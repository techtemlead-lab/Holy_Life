# ADR-001: Do Not Use Kubernetes Initially

## Status

Accepted for the initial release.

## Decision

Use Docker Compose for local development, staging, and the first production deployment. Do not introduce Kubernetes.

## Reason

The initial platform is one modular application with one primary database. Kubernetes would add cluster administration, ingress, persistent-volume, secret-management, observability, upgrade, and recovery complexity before the product has demonstrated a need for multi-node orchestration.

## Revisit when

- Multiple application replicas are continuously required.
- High availability across multiple nodes is contractual.
- Deployments require automatic rescheduling after node failure.
- The system has multiple independently scaled services and workers.
- The team has operational ownership and monitoring for a cluster.
