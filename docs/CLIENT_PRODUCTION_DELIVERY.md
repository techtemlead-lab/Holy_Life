# Client Production Delivery

`setup/CONFIGURE_CLIENT_PRODUCTION.ps1` is the terminal-only client installer. It:

1. bootstraps the client's Ubuntu VPS;
2. creates deployment keys and a generated production environment;
3. configures the `client-production` GitHub environment;
4. attempts to configure a required reviewer;
5. installs encrypted off-site backup, restore testing, monitoring, logging, and VPS hardening;
6. triggers the manual production deployment workflow with an exact commit SHA;
7. verifies public health.

The production workflow requires both an exact tested commit SHA and the literal confirmation `DEPLOY_PRODUCTION`. GitHub environment approval is applied when the repository plan supports it.
