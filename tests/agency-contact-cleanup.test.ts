import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  buildAuthEmailContent,
  resolveAuthEmailSupport,
} from "../src/lib/auth/delivery";
import {
  isPlaceholderOrAgencyEmail,
  isPlaceholderOrAgencyPhone,
  isProductionBrandingContact,
} from "../src/lib/launch/status";

function walkSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "generated") continue;
      results.push(...walkSourceFiles(fullPath));
      continue;
    }
    if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      results.push(fullPath);
    }
  }
  return results;
}

test("launch branding validator rejects starter placeholders and hardcoded agency contacts", () => {
  assert.equal(isPlaceholderOrAgencyEmail(""), true);
  assert.equal(isPlaceholderOrAgencyEmail("support@holylife.example"), true);
  assert.equal(isPlaceholderOrAgencyEmail("owner@holylife.local"), true);
  assert.equal(isPlaceholderOrAgencyEmail("techtemlead@gmail.com"), true);
  assert.equal(isPlaceholderOrAgencyEmail("ops@holylife.techteamlead.com"), true);
  assert.equal(isPlaceholderOrAgencyEmail("care@holylife.com.bd"), false);

  assert.equal(isPlaceholderOrAgencyPhone(""), true);
  assert.equal(isPlaceholderOrAgencyPhone("+8801XXXXXXXXX"), true);
  assert.equal(isPlaceholderOrAgencyPhone("+8801790789691"), true);
  assert.equal(isPlaceholderOrAgencyPhone("01790789691"), true);
  assert.equal(isPlaceholderOrAgencyPhone("+8801711223344"), false);

  assert.equal(isProductionBrandingContact("techtemlead@gmail.com", "+8801711223344"), false);
  assert.equal(isProductionBrandingContact("care@holylife.com.bd", "+8801790789691"), false);
  assert.equal(isProductionBrandingContact("support@holylife.example", "+8801XXXXXXXXX"), false);
  assert.equal(isProductionBrandingContact("care@holylife.com.bd", "+8801711223344"), true);
});

test("auth email support resolves client branding dynamically and omits agency/placeholder values", () => {
  const realSupport = resolveAuthEmailSupport({
    name: "Holy Life Care",
    address: "House 12, Dhaka",
    supportEmail: "care@holylife.com.bd",
    supportPhone: "+8801711223344",
  });
  assert.deepEqual(realSupport, {
    brandName: "Holy Life Care",
    address: "House 12, Dhaka",
    supportEmail: "care@holylife.com.bd",
    supportPhone: "+8801711223344",
  });

  const placeholderSupport = resolveAuthEmailSupport({
    name: "Holy Life",
    address: "Rangpur, Bangladesh",
    supportEmail: "support@holylife.example",
    supportPhone: "+8801XXXXXXXXX",
  });
  assert.equal(placeholderSupport.supportEmail, null);
  assert.equal(placeholderSupport.supportPhone, null);

  const agencySupport = resolveAuthEmailSupport({
    name: "Holy Life",
    address: "Rangpur, Bangladesh",
    supportEmail: "techtemlead@gmail.com",
    supportPhone: "+8801790789691",
  });
  assert.equal(agencySupport.supportEmail, null);
  assert.equal(agencySupport.supportPhone, null);
});

test("auth email builder renders dynamic support footer and escapes HTML injection payloads", () => {
  const email = buildAuthEmailContent(
    {
      channel: "EMAIL",
      target: "member@example.com",
      purpose: "EMAIL_VERIFY",
      code: "123456",
      token: "tok_abc",
    },
    "https://holylife.com.bd/verify?token=tok_abc",
    {
      brandName: 'Holy <script>alert(1)</script> "Life"',
      address: "Dhaka & Rangpur",
      supportEmail: "care@holylife.com.bd",
      supportPhone: "+8801711223344",
    },
  );

  assert.match(email.html, /Holy &lt;script&gt;alert\(1\)&lt;\/script&gt; &quot;Life&quot;/);
  assert.match(email.html, /Dhaka &amp; Rangpur/);
  assert.match(email.html, /Support: care@holylife\.com\.bd · \+8801711223344/);
  assert.match(email.text, /Support: care@holylife\.com\.bd \| \+8801711223344/);
  assert.doesNotMatch(email.html, /<script>/);

  const withoutSupport = buildAuthEmailContent(
    {
      channel: "EMAIL",
      target: "member@example.com",
      purpose: "PASSWORD_RESET",
      code: "654321",
      token: "tok_xyz",
    },
    "https://holylife.com.bd/reset-password?token=tok_xyz",
    {
      brandName: "Holy Life",
      address: "Rangpur, Bangladesh",
      supportEmail: null,
      supportPhone: null,
    },
  );
  assert.doesNotMatch(withoutSupport.html, /Support:/);
  assert.doesNotMatch(withoutSupport.text, /Support:/);
});

test("runtime source tree and env templates contain no hardcoded agency contacts or demo domain", () => {
  const sourceFiles = walkSourceFiles("src");
  for (const file of [...sourceFiles, ".env.example", ".env.production.example"]) {
    const content = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(content, /techtemlead@gmail\.com/i, `Found agency email in ${file}`);
    assert.doesNotMatch(content, /holylife\.techteamlead\.com/i, `Found demo domain in ${file}`);
    assert.doesNotMatch(content, /\+8801790789691/, `Found agency phone in ${file}`);
  }

  for (const envFile of [".env.example", ".env.production.example"]) {
    const content = fs.readFileSync(envFile, "utf8");
    assert.doesNotMatch(content, /shaonk640@gmail\.com/i, `Found personal email in ${envFile}`);
  }
});
