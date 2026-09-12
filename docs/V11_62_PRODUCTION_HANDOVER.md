# V11.62 — Production Readiness, Deployment & Handover

## Purpose

V11.62 closes the deployment/handover gap without adding another business module.

Phase 14 already provides the application-level launch-readiness gate. V11.62 does not duplicate or bypass it. This release hardens the client-production delivery path around that gate so an operator can prove which tested commit was deployed, run a non-secret production preflight, retain release evidence, and hand over a documented recovery/operations process.

## Release boundary

V11.62 must not be described as final business launch approval.

A successful V11.62 production deployment means:

- the exact commit had all required CI jobs successful;
- immutable application/migrator images were selected;
- the remote production environment passed non-secret deployment preflight;
- a fresh off-site pre-deployment backup was requested;
- deployment health/smoke gates passed;
- a non-secret production evidence artifact was captured.

The Primary Super Admin launch decision remains authoritative at:

`/admin/launch-readiness`

## New production controls

### 1. Exact tested-commit gate

The client-production workflow rejects non-40-character release references and verifies six successful CI checks on the exact requested commit:

1. quality;
2. terraform-check;
3. publish-app;
4. publish-migrator;
5. security-image;
6. deploy-demo.

This prevents a manually entered SHA from becoming production-approved merely because an image tag exists.

### 2. Production preflight

`deploy/production-preflight.sh` is read-only with respect to application/database state.

It validates:

- environment and operations files exist;
- both sensitive configuration files use mode 600;
- public `APP_URL` uses HTTPS;
- critical database/auth/owner/operations values are configured without printing them;
- verified-contact and reverse-proxy security assumptions remain enabled;
- application image equals the requested immutable release SHA;
- migrator image has the content-addressed tag used by the CI pipeline;
- Compose resolves with the intended images;
- off-site backup, restore-test, and repository-integrity operations are configured;
- required timers are enabled;
- disk usage is not in the emergency deployment range.

Provider modes and missing evidence markers are warnings because final launch acceptance is controlled separately.

### 3. Production release evidence

`deploy/release-evidence.sh` verifies the running `current.env` release equals the requested SHA, reruns the production smoke suite, and emits only non-secret operational evidence.

The client-production workflow retains the report for 90 days.

### 4. Scanner consistency

The client-production image gate is aligned with the main CI pipeline on Trivy `0.69.3`.

## Handover checklist

Before transferring production operations, record and verify all of the following.

### Access ownership

- [ ] Primary Super Admin identity is confirmed.
- [ ] Client controls the production domain/DNS account.
- [ ] Client controls the GitHub organization/repository access required for emergency deployment.
- [ ] `holyops` key ownership and emergency access procedure are documented.
- [ ] Plaintext bootstrap/recovery credential files have been moved to an encrypted vault and deleted from Downloads.

### Application release

- [ ] Final release SHA is recorded.
- [ ] Exact-SHA CI shows all six required jobs successful.
- [ ] Client-production evidence artifact is downloaded/archived.
- [ ] `/api/health` reports `ok` and database `reachable`.
- [ ] Production smoke suite passes.
- [ ] `/admin/launch-readiness` state has been reviewed.

### Backup and disaster recovery

- [ ] Latest off-site backup evidence is current.
- [ ] Latest isolated restore-test evidence is current.
- [ ] Latest restic repository-integrity evidence is current.
- [ ] Restic/S3 credentials are held in an encrypted vault separate from the VPS.
- [ ] A quarterly clean-VPS disaster-recovery rehearsal has an owner and due date.
- [ ] DNS cutover/recovery access is documented.

### Monitoring and jobs

- [ ] Monitor timer is enabled.
- [ ] Diagnostics timer is enabled.
- [ ] Backup timer is enabled.
- [ ] Restore-test timer is enabled.
- [ ] Repository-check timer is enabled.
- [ ] Messaging dispatcher timer is enabled.
- [ ] Payment reconciliation timer is enabled.
- [ ] Alert destination(s) are tested or explicitly accepted as deferred.

### Provider/business acceptance

- [ ] Production authentication delivery is configured and accepted.
- [ ] SSLCOMMERZ/bKash production acceptance is complete if online payment is enabled.
- [ ] SMS/WhatsApp provider acceptance is complete if external messaging is enabled.
- [ ] Clinical browser UAT is accepted.
- [ ] Analytics/audit/backup browser UAT is accepted.
- [ ] Privacy/Terms/public content review is accepted.

A deployment may be healthy while one or more provider/business acceptance items remain pending. In that case, handover documentation must say so and launch readiness must remain blocked.

## Rollback

Application rollback:

```bash
sudo CONFIRM_ROLLBACK=YES_ROLLBACK_HOLY_LIFE /opt/holy-life/deploy/rollback.sh
```

Rollback changes the application release state only. Database migrations are not automatically reversed. Only forward-compatible migrations should be deployed while the previous application image is retained as the rollback target.

After rollback, re-run:

```bash
sudo /opt/holy-life/deploy/smoke-test.sh
```

## Disaster recovery

For loss of the VPS, follow `docs/DISASTER_RECOVERY.md` and the terminal recovery workflow rather than attempting an ad-hoc restore on an unknown host.

Required recovery material must exist outside the failed VPS:

- restic repository credentials/password;
- GitHub package/repository access;
- production environment recovery material;
- operations SSH/recovery access;
- DNS provider access.

## Incident evidence

During an incident, preserve evidence before destructive remediation when possible:

```bash
sudo /opt/holy-life/ops/logs/collect-diagnostics.sh
sudo journalctl -t holy-life-monitor -n 300 --no-pager
sudo systemctl list-timers 'holy-life-*' --all
docker ps --no-trunc
```

Do not paste production secrets, full `.env.production`, `/etc/holy-life/ops.env`, database dumps, session tokens, provider credentials, or private keys into issue trackers or chat.

## Definition of done

V11.62 code is complete when:

- the production workflow verifies exact-SHA CI;
- production preflight is installed and used;
- production release evidence is uploaded;
- Trivy versions are aligned;
- handover/operations documentation is current;
- CI is green and demo deployment remains healthy;
- no Prisma migration is introduced by V11.62.

Client launch is complete only when the separate application launch-readiness gate is `READY FOR LAUNCH`.
