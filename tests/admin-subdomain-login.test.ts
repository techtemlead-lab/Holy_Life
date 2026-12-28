import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { NextRequest } from "next/server";
import {
  ADMIN_SURFACE_HEADER,
  adminAppOrigin,
  allowedAppOrigins,
  isAdminSubdomainHost,
  normalizeHostHeader,
} from "../src/lib/auth/hosts";
import { assertSameOrigin } from "../src/lib/auth/request";
import { appRedirect, appRedirectWithMessage } from "../src/lib/http/redirect";
import { proxy } from "../src/proxy";

const read = (filePath: string) => readFileSync(filePath, "utf8");

function withEnv<T>(vars: Record<string, string | undefined>, fn: () => T): T {
  const previous: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(vars)) {
    previous[key] = process.env[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  try {
    return fn();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

test("adminAppOrigin derives admin subdomain cleanly for localhost, prod, www, IP, and explicit env", () => {
  withEnv({ APP_URL: "http://localhost:3000", ADMIN_APP_URL: undefined }, () => {
    assert.equal(adminAppOrigin(), "http://admin.localhost:3000");
    assert.deepEqual(allowedAppOrigins(), [
      "http://localhost:3000",
      "http://admin.localhost:3000",
    ]);
  });

  withEnv({ APP_URL: "https://holylife.com", ADMIN_APP_URL: undefined }, () => {
    assert.equal(adminAppOrigin(), "https://admin.holylife.com");
  });

  withEnv({ APP_URL: "https://www.holylife.com", ADMIN_APP_URL: undefined }, () => {
    assert.equal(adminAppOrigin(), "https://admin.holylife.com");
  });

  withEnv({ APP_URL: "http://127.0.0.1:3000", ADMIN_APP_URL: undefined }, () => {
    assert.equal(adminAppOrigin(), "http://admin.localhost:3000");
  });

  withEnv({ APP_URL: "http://192.168.1.20:3000", ADMIN_APP_URL: undefined }, () => {
    assert.equal(adminAppOrigin(), "http://192.168.1.20:3000");
  });

  withEnv(
    { APP_URL: "https://holylife.com", ADMIN_APP_URL: "https://panel.holylife.com/login" },
    () => {
      assert.equal(adminAppOrigin(), "https://panel.holylife.com");
    },
  );
});

test("isAdminSubdomainHost accepts exact admin host and rejects spoofed hosts", () => {
  assert.equal(normalizeHostHeader("Admin.Localhost:3000"), "admin.localhost");
  assert.equal(normalizeHostHeader("[::1]:3000"), "[::1]");
  assert.equal(normalizeHostHeader("admin.localhost:3000, proxy:80"), "admin.localhost");

  withEnv({ APP_URL: "http://localhost:3000", ADMIN_APP_URL: undefined }, () => {
    assert.equal(isAdminSubdomainHost("admin.localhost:3000"), true);
    assert.equal(isAdminSubdomainHost("ADMIN.LOCALHOST"), true);
    assert.equal(isAdminSubdomainHost("localhost:3000"), false);
    assert.equal(isAdminSubdomainHost("admin.evil.com"), false);
    assert.equal(isAdminSubdomainHost("fakeadmin.localhost:3000"), false);
    assert.equal(isAdminSubdomainHost(""), false);
  });

  withEnv({ APP_URL: "https://holylife.com", ADMIN_APP_URL: undefined }, () => {
    assert.equal(isAdminSubdomainHost("admin.holylife.com"), true);
    assert.equal(isAdminSubdomainHost("holylife.com"), false);
    assert.equal(isAdminSubdomainHost("admin.localhost:3000"), false);
    assert.equal(isAdminSubdomainHost("admin.evil.com"), false);
  });
});

test("assertSameOrigin accepts main and admin origins while rejecting cross-site and unknown origins", () => {
  withEnv({ APP_URL: "http://localhost:3000", ADMIN_APP_URL: undefined }, () => {
    const adminReq = new NextRequest("http://admin.localhost:3000/api/admin/login", {
      method: "POST",
      headers: {
        host: "admin.localhost:3000",
        origin: "http://admin.localhost:3000",
        "sec-fetch-site": "same-origin",
      },
    });
    assert.doesNotThrow(() => assertSameOrigin(adminReq));

    const memberReq = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
        "sec-fetch-site": "same-origin",
      },
    });
    assert.doesNotThrow(() => assertSameOrigin(memberReq));

    const evilOriginReq = new NextRequest("http://admin.localhost:3000/api/admin/login", {
      method: "POST",
      headers: {
        host: "admin.localhost:3000",
        origin: "https://evil.example",
      },
    });
    assert.throws(() => assertSameOrigin(evilOriginReq), /Cross-origin/);

    const crossSiteReq = new NextRequest("http://admin.localhost:3000/api/admin/login", {
      method: "POST",
      headers: {
        host: "admin.localhost:3000",
        origin: "http://admin.localhost:3000",
        "sec-fetch-site": "cross-site",
      },
    });
    assert.throws(() => assertSameOrigin(crossSiteReq), /Cross-origin/);
  });
});

test("appRedirect and appRedirectWithMessage return relative same-host Location headers", () => {
  const redir = appRedirect("/admin/website");
  assert.equal(redir.status, 303);
  assert.equal(redir.headers.get("location"), "/admin/website");

  const withMsg = appRedirectWithMessage("/admin/website", "success", "Saved", { tab: "about" });
  assert.equal(withMsg.status, 303);
  assert.equal(withMsg.headers.get("location"), "/admin/website?success=Saved&tab=about");

  assert.throws(() => appRedirect("//evil.example/phish"));
});

test("proxy routes admin.localhost cleanly while leaving localhost:3000 untouched", () => {
  withEnv({ APP_URL: "http://localhost:3000", ADMIN_APP_URL: undefined }, () => {
    // Main host /login stays untouched
    const mainLogin = proxy(
      new NextRequest("http://localhost:3000/login", {
        headers: { host: "localhost:3000" },
      }),
    );
    assert.equal(mainLogin.headers.get("x-middleware-rewrite"), null);
    assert.equal(mainLogin.headers.get("location"), null);

    // Admin host /login rewrites internally to /admin-login preserving query
    const adminLogin = proxy(
      new NextRequest("http://admin.localhost:3000/login?returnTo=%2Fadmin%2Fblog", {
        headers: { host: "admin.localhost:3000" },
      }),
    );
    assert.match(
      adminLogin.headers.get("x-middleware-rewrite") ?? "",
      /\/admin-login\?returnTo=%2Fadmin%2Fblog$/,
    );
    assert.equal(
      adminLogin.headers.get(`x-middleware-request-${ADMIN_SURFACE_HEADER}`),
      "admin",
    );

    // Admin host /admin-login redirects canonically to /login
    const adminLegacy = proxy(
      new NextRequest("http://admin.localhost:3000/admin-login?error=bad", {
        headers: { host: "admin.localhost:3000" },
      }),
    );
    assert.match(adminLegacy.headers.get("location") ?? "", /\/login\?error=bad$/);

    // Admin host / redirects to /login without session, /admin with session
    const adminRootAnon = proxy(
      new NextRequest("http://admin.localhost:3000/", {
        headers: { host: "admin.localhost:3000" },
      }),
    );
    assert.match(adminRootAnon.headers.get("location") ?? "", /\/login$/);

    const adminRootAuthed = proxy(
      new NextRequest("http://admin.localhost:3000/", {
        headers: { host: "admin.localhost:3000", cookie: "holy_life_session=tok" },
      }),
    );
    assert.match(adminRootAuthed.headers.get("location") ?? "", /\/admin$/);

    // Forgot/reset password rewrites on admin host
    const adminForgot = proxy(
      new NextRequest("http://admin.localhost:3000/forgot-password", {
        headers: { host: "admin.localhost:3000" },
      }),
    );
    assert.match(adminForgot.headers.get("x-middleware-rewrite") ?? "", /\/admin-forgot-password$/);

    const adminReset = proxy(
      new NextRequest("http://admin.localhost:3000/reset-password?token=abc", {
        headers: { host: "admin.localhost:3000" },
      }),
    );
    assert.match(
      adminReset.headers.get("x-middleware-rewrite") ?? "",
      /\/admin-reset-password\?token=abc$/,
    );
  });
});

test("login pages, admin login API, logout API, and next config wire admin subdomain cleanly", () => {
  const loginPage = read("src/app/login/page.tsx");
  assert.match(loginPage, /adminAppOrigin\(\)/);
  assert.match(loginPage, /href=\{adminLoginHref\}/);

  const adminLoginPage = read("src/app/admin-login/page.tsx");
  assert.match(adminLoginPage, /isAdminSubdomainHost/);
  assert.match(adminLoginPage, /memberLoginHref/);
  assert.match(adminLoginPage, /signed-out/);

  const adminLoginApi = read("src/app/api/admin/login/route.ts");
  assert.match(adminLoginApi, /resolveRequestOrigin\(request\)/);
  assert.match(adminLoginApi, /isAdminHost \? "\/login" : "\/admin-login"/);

  const logoutApi = read("src/app/api/auth/logout/route.ts");
  assert.match(logoutApi, /resolveRequestOrigin\(request\)/);

  const nextConfig = read("next.config.ts");
  assert.match(nextConfig, /allowedDevOrigins: \["localhost", "admin\.localhost", "\*\.localhost"\]/);
  assert.match(nextConfig, /"\/admin-login"/);
});

test("proxy redirects use adminAppOrigin behind Docker/Nginx and bootstrap configures admin subdomain", () => {
  withEnv(
    { APP_URL: "https://holylife.techteamlead.com", ADMIN_APP_URL: undefined },
    () => {
      const anonRoot = proxy(
        new NextRequest("http://127.0.0.1:3000/", {
          headers: { host: "admin.holylife.techteamlead.com" },
        }),
      );
      assert.equal(
        anonRoot.headers.get("location"),
        "https://admin.holylife.techteamlead.com/login",
      );

      const authedRoot = proxy(
        new NextRequest("http://127.0.0.1:3000/", {
          headers: {
            host: "admin.holylife.techteamlead.com",
            cookie: "holy_life_session=tok",
          },
        }),
      );
      assert.equal(
        authedRoot.headers.get("location"),
        "https://admin.holylife.techteamlead.com/admin",
      );

      const legacyLogin = proxy(
        new NextRequest("http://127.0.0.1:3000/admin-login?error=bad", {
          headers: { host: "admin.holylife.techteamlead.com" },
        }),
      );
      assert.equal(
        legacyLogin.headers.get("location"),
        "https://admin.holylife.techteamlead.com/login?error=bad",
      );
    },
  );

  const superAdminPage = read("src/app/super-admin/page.tsx");
  assert.match(superAdminPage, /adminAppOrigin\(\)/);
  assert.match(superAdminPage, /href=\{adminLoginHref\}/);

  const bootstrap = read("deploy/bootstrap-vps.sh");
  assert.match(bootstrap, /ADMIN_DOMAIN=/);
  assert.match(bootstrap, /X-Forwarded-Host/);
  assert.match(bootstrap, /CERTBOT_DOMAINS/);
});
