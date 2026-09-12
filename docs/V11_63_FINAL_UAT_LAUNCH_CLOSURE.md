# V11.63 — Final UAT, Launch Approval & Client Handover Closure

## Purpose

V11.63 closes the automated UAT and handover-evidence gap without adding another business module or bypassing the existing launch-readiness gate.

The authoritative final business decision remains `/admin/launch-readiness`. This release adds a final, non-secret production evidence pass and a client sign-off record around that existing gate.

## What V11.63 proves automatically

For the exact deployed release SHA, `deploy/final-uat-evidence.sh` verifies:

1. the running release state still matches the exact requested 40-character Git SHA;
2. the existing production smoke suite passes;
3. `/shop`, `/courses`, `/blog`, and `/our-expertise` return HTTP 200;
4. anonymous `/admin/launch-readiness` access is redirected to authentication;
5. anonymous audit CSV export is denied with HTTP 401/403;
6. backup, restore-test, repository-check, monitoring, diagnostics, messaging-dispatch, and payment-reconciliation timers remain enabled;
7. backup, isolated restore-test, and repository-integrity evidence markers exist;
8. current authentication-delivery, messaging, and payment provider modes are recorded without printing credentials.

The script is read-only with respect to application data and does not alter launch acceptance.

## What automated UAT does not prove

The following remain human/client acceptance boundaries:

- correctness of real payment provider credentials and provider-side production approval;
- successful real-money/payment acceptance when the provider is enabled;
- SMS/WhatsApp provider acceptance and sender/account approval;
- clinical browser review by the responsible Holy Life operator;
- final public/legal/privacy copy approval;
- Primary Super Admin acceptance of every manual launch-readiness gate;
- final GO/HOLD decision.

A green CI run, successful deployment, or `AutomatedFinalUAT=PASS` must never be presented as the client's final launch approval.

## Evidence chain

The final release evidence chain is:

1. exact release SHA;
2. six successful Holy Life CI checks;
3. immutable application/migrator images;
4. production preflight;
5. pre-deployment off-site backup;
6. deployment health and smoke verification;
7. V11.62 production release evidence artifact;
8. V11.63 final UAT baseline evidence artifact;
9. `/admin/launch-readiness` = `READY FOR LAUNCH`;
10. Primary Super Admin/client GO decision.

GitHub Actions retains the final UAT artifact for 90 days as:

`holy-life-final-uat-evidence-<release-sha>`

## Critical business UAT map

The full CI suite remains the automated regression layer for the application workflows. Client/browser UAT should sample these critical paths before final approval:

### Identity and access

- Member login and verified-contact behavior.
- Admin login and permission-limited navigation.
- Primary Super Admin dedicated login.
- Active session/revocation behavior.
- Failed-login monitoring and lockout visibility.

### Healthcare

- Appointment request/confirmation.
- Check-in/consultation lifecycle.
- Vitals/clinical profile updates.
- Prescription create/sign/revise/repeat/PDF.
- Patient-visible prescription access.

### Commerce

- Product/cart/checkout.
- Inventory-backed order lifecycle.
- Payment evidence/reconciliation.
- Cancellation/refund behavior.

### Learning

- Course enrollment.
- Paid-course access when applicable.
- Lesson progress/quiz/review.
- Certificate/completion behavior.

### Wellness/programs

- Program enrollment.
- Check-ins/milestones.
- Progress metrics.
- Private before/after transformation images.

### Messaging

- Internal messaging/notification path.
- SMS provider acceptance when enabled.
- WhatsApp provider acceptance when enabled.

### Reports and security

- Analytics/report access under RBAC.
- Audit export access.
- Failed-login/security monitoring.
- Backup/restore readiness evidence.

## Final launch acceptance record

Complete this section outside the code-change process at handover.

- Final release SHA: ________________________________
- Exact-SHA CI run: _________________________________
- V11.62 production evidence artifact archived: [ ] YES [ ] NO
- V11.63 final UAT evidence artifact archived: [ ] YES [ ] NO
- `/admin/launch-readiness` shows `READY FOR LAUNCH`: [ ] YES [ ] NO
- Primary Super Admin identity confirmed: [ ] YES [ ] NO
- Clinical/browser UAT accepted: [ ] YES [ ] NO
- Payment-provider acceptance: [ ] COMPLETE [ ] DEFERRED/DISABLED
- SMS provider acceptance: [ ] COMPLETE [ ] DEFERRED/DISABLED
- WhatsApp provider acceptance: [ ] COMPLETE [ ] DEFERRED/DISABLED
- Legal/privacy/public content accepted: [ ] YES [ ] NO
- Backup/restore/repository evidence reviewed: [ ] YES [ ] NO
- Client operations/recovery ownership handed over: [ ] YES [ ] NO

### Decision

- [ ] **GO — public launch approved**
- [ ] **HOLD — one or more launch conditions remain incomplete**

Decision by: _________________________________________

Role: _______________________________________________

UTC/Bangladesh date and time: ________________________

Acceptance note / deferred boundary:

____________________________________________________________________

____________________________________________________________________

## GO rule

Select **GO** only when:

- the deployed exact SHA has successful required CI;
- production health/UAT evidence is green;
- `/admin/launch-readiness` is `READY FOR LAUNCH`;
- every mandatory provider/business boundary has either been accepted or intentionally disabled/deferred in a way consistent with launch-readiness;
- the Primary Super Admin/client has explicitly approved launch.

Otherwise the correct decision is **HOLD**.

## Database and rollback boundary

V11.63 introduces no Prisma schema change and no migration.

Application rollback continues to use the documented immutable-image rollback procedure. Database migrations from earlier releases are not automatically reversed.
