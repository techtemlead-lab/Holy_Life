"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  ShieldCheck,
  Sparkles,
  UserPlus,
  UserX,
} from "lucide-react";

export type LinkableDoctorUser = {
  id: string;
  name: string;
  email: string | null;
  status: string;
};

export type LinkedDoctorUser = {
  id: string;
  name: string;
  email: string | null;
  status: string;
};

function generateReadablePassword(): string {
  const digits = new Uint32Array(1);
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(digits);
  } else {
    digits[0] = Math.floor(Math.random() * 900000) + 100000;
  }
  const num = String(1000 + (digits[0]! % 9000));
  const suffixChars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz";
  const extra = new Uint32Array(2);
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(extra);
  }
  const c1 = suffixChars[extra[0]! % suffixChars.length] ?? "K";
  const c2 = suffixChars[extra[1]! % suffixChars.length] ?? "m";
  return `HlDoc#${num}${c1}${c2}`;
}

export function DoctorAccountFields({
  mode,
  linkedUser = null,
  linkableUsers = [],
}: {
  mode: "create" | "edit";
  linkedUser?: LinkedDoctorUser | null;
  linkableUsers?: LinkableDoctorUser[];
}) {
  const [accountMode, setAccountMode] = useState<"CREATE" | "LINK" | "NONE">(
    mode === "create" ? "CREATE" : "NONE",
  );
  const [passwordValue, setPasswordValue] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleGenerate = () => {
    const generated = generateReadablePassword();
    setPasswordValue(generated);
    setShowPassword(true);
    setCopied(false);
  };

  const handleCopy = async () => {
    if (!passwordValue) return;
    try {
      await navigator.clipboard.writeText(passwordValue);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  // Already linked doctor account (Edit page)
  if (linkedUser) {
    return (
      <div className="space-y-4">
        <input name="accountMode" type="hidden" value="KEEP" />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/90 bg-emerald-50/55 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/25">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <CheckCircle2 className="size-5" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                {linkedUser.name}
              </p>
              <p className="truncate font-mono text-xs text-emerald-800 dark:text-emerald-300">
                {linkedUser.email || "No email"}
              </p>
              <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                Connected · Status: {linkedUser.status} · Signs in at{" "}
                <code className="rounded bg-emerald-100/80 px-1 py-0.5 font-mono text-[10.5px] dark:bg-emerald-900/50">
                  /admin-login
                </code>
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-background px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:border-emerald-800 dark:text-emerald-300">
            <ShieldCheck className="size-3.5" />
            Doctor role active
          </span>
        </div>

        <div className="space-y-2 rounded-xl border border-border/80 bg-background p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="block text-xs font-semibold text-foreground">
                Reset doctor password (optional)
              </span>
              <span className="block text-[11px] text-muted-foreground">
                Leave blank to keep the current password. Setting a new password signs out active sessions immediately.
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <div className="relative min-w-[220px] flex-1">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                autoComplete="new-password"
                className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-9 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                maxLength={128}
                name="resetPassword"
                onChange={(event) => setPasswordValue(event.target.value)}
                placeholder="Enter new password or click Generate"
                type={showPassword ? "text" : "password"}
                value={passwordValue}
              />
              <button
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 inline-flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded !text-xs !leading-none text-muted-foreground hover:bg-secondary hover:text-foreground"
                onClick={() => setShowPassword((prev) => !prev)}
                type="button"
              >
                {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
              </button>
            </div>
            <button
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3 !text-xs !font-semibold !leading-none text-foreground transition hover:bg-secondary"
              onClick={handleGenerate}
              type="button"
            >
              <Sparkles className="size-3.5 text-emerald-700 dark:text-emerald-400" />
              Generate
            </button>
            {passwordValue ? (
              <button
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 !text-xs !font-semibold !leading-none text-emerald-800 transition hover:bg-emerald-100"
                onClick={handleCopy}
                type="button"
              >
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <input name="accountMode" type="hidden" value={accountMode} />

      {/* Mode selector cards */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <button
          className={`flex cursor-pointer flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition ${
            accountMode === "CREATE"
              ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-500/30 dark:border-emerald-700 dark:bg-emerald-950/35"
              : "border-border bg-background hover:border-border/90 hover:bg-secondary/40"
          }`}
          onClick={() => setAccountMode("CREATE")}
          type="button"
        >
          <span className="inline-flex items-center gap-1.5 !text-xs !font-bold !leading-tight text-foreground">
            <UserPlus className="size-3.5 text-emerald-700 dark:text-emerald-400" />
            Create login account
          </span>
          <span className="text-[11px] font-normal leading-snug text-muted-foreground">
            Register Email &amp; Password with Doctor role.
          </span>
        </button>

        <button
          className={`flex cursor-pointer flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition ${
            accountMode === "LINK"
              ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-500/30 dark:border-emerald-700 dark:bg-emerald-950/35"
              : "border-border bg-background hover:border-border/90 hover:bg-secondary/40"
          }`}
          onClick={() => setAccountMode("LINK")}
          type="button"
        >
          <span className="inline-flex items-center gap-1.5 !text-xs !font-bold !leading-tight text-foreground">
            <Link2 className="size-3.5 text-sky-700 dark:text-sky-400" />
            Link existing user
          </span>
          <span className="text-[11px] font-normal leading-snug text-muted-foreground">
            Attach Doctor role to an existing account.
          </span>
        </button>

        <button
          className={`flex cursor-pointer flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition ${
            accountMode === "NONE"
              ? "border-slate-500 bg-secondary/70 ring-1 ring-slate-400/25"
              : "border-border bg-background hover:border-border/90 hover:bg-secondary/40"
          }`}
          onClick={() => setAccountMode("NONE")}
          type="button"
        >
          <span className="inline-flex items-center gap-1.5 !text-xs !font-bold !leading-tight text-foreground">
            <UserX className="size-3.5 text-muted-foreground" />
            Skip for now
          </span>
          <span className="text-[11px] font-normal leading-snug text-muted-foreground">
            Only save public profile without login.
          </span>
        </button>
      </div>

      {/* CREATE mode panel */}
      {accountMode === "CREATE" ? (
        <div className="space-y-4 rounded-xl border border-emerald-200/80 bg-emerald-50/30 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/15">
          <p className="flex items-start gap-2 text-xs text-emerald-950 dark:text-emerald-200">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <span>
              Creates an active login account with the <strong>Doctor</strong> (<code>ASSIGNED</code>) role. The doctor can sign in immediately at{" "}
              <code className="rounded bg-emerald-100/90 px-1 py-0.5 font-mono text-[11px] dark:bg-emerald-900/50">
                /admin-login
              </code>
              .
            </span>
          </p>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-foreground">
                Login Email{" "}
                <span className="font-normal text-muted-foreground">(optional if Contact Email is filled)</span>
              </span>
              <input
                autoComplete="off"
                className="h-9.5 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                maxLength={254}
                name="loginEmail"
                placeholder="doctor@holylife.com (blank = use Contact Email)"
                type="email"
              />
            </label>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-foreground" htmlFor="doctor-login-password">
                Login Password <span className="text-rose-600">*</span>
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[180px] flex-1">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    autoComplete="new-password"
                    className="h-9.5 w-full rounded-lg border border-input bg-background pl-9 pr-9 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    id="doctor-login-password"
                    maxLength={128}
                    name="loginPassword"
                    onChange={(event) => setPasswordValue(event.target.value)}
                    placeholder="Enter password or click Generate"
                    required
                    type={showPassword ? "text" : "password"}
                    value={passwordValue}
                  />
                  <button
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 inline-flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded !text-xs !leading-none text-muted-foreground hover:bg-secondary hover:text-foreground"
                    onClick={() => setShowPassword((prev) => !prev)}
                    type="button"
                  >
                    {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  </button>
                </div>
                <button
                  className="inline-flex h-9.5 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 !text-xs !font-semibold !leading-none text-foreground transition hover:bg-secondary"
                  onClick={handleGenerate}
                  type="button"
                >
                  <Sparkles className="size-3.5 text-emerald-700 dark:text-emerald-400" />
                  Generate
                </button>
                {passwordValue ? (
                  <button
                    className="inline-flex h-9.5 cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 !text-xs !font-semibold !leading-none text-emerald-800 transition hover:bg-emerald-100"
                    onClick={handleCopy}
                    type="button"
                  >
                    {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                ) : null}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Save or copy this password to share securely with the doctor.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* LINK mode panel */}
      {accountMode === "LINK" ? (
        <div className="space-y-3 rounded-xl border border-sky-200/80 bg-sky-50/40 p-4 dark:border-sky-900/50 dark:bg-sky-950/20">
          <p className="text-xs text-sky-950 dark:text-sky-200">
            Select an existing active user account. Holy Life will attach the <strong>Doctor</strong> (<code>ASSIGNED</code>) role and link it to this profile.
          </p>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-foreground">
              Existing user account <span className="text-rose-600">*</span>
            </span>
            <select
              className="h-9.5 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              defaultValue=""
              name="linkUserId"
              required
            >
              <option disabled value="">
                Select user to link...
              </option>
              {linkableUsers.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} · {user.email || "No email"} ({user.status})
                </option>
              ))}
            </select>
          </label>
          {linkableUsers.length === 0 ? (
            <p className="text-[11px] text-amber-800 dark:text-amber-300">
              No unlinked active users found. Choose &ldquo;Create login account&rdquo; instead.
            </p>
          ) : null}
        </div>
      ) : null}

      {/* NONE mode panel */}
      {accountMode === "NONE" ? (
        <div className="rounded-xl border border-dashed border-border bg-secondary/25 px-4 py-3 text-xs text-muted-foreground">
          {mode === "create"
            ? "Creates only the public doctor profile. You can create or link a login account later from the doctor's profile page."
            : "Existing login status will remain unchanged. Select \"Create login account\" or \"Link existing user\" anytime to enable portal access."}
        </div>
      ) : null}
    </div>
  );
}
