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
  X,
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

function getPasswordStrength(value: string): { label: string; className: string } {
  if (value.length < 8) {
    return {
      label: "Weak (min 8 characters)",
      className:
        "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300",
    };
  }
  const hasUpper = /[A-Z]/.test(value);
  const hasNumOrSymbol = /[\d!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(value);
  if (value.length >= 10 && hasUpper && hasNumOrSymbol) {
    return {
      label: "Strong password",
      className:
        "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300",
    };
  }
  return {
    label: "Good password",
    className:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300",
  };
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
            <div className="min-w-0 space-y-1">
              <p className="text-[15px] font-bold text-emerald-950 dark:text-emerald-100">
                {linkedUser.name}
              </p>
              <p className="truncate font-mono text-[13px] text-emerald-800 dark:text-emerald-300">
                {linkedUser.email || "No email"}
              </p>
              <p className="text-[12.5px] text-emerald-800/85 dark:text-emerald-300/85">
                Connected · Status: {linkedUser.status} · Signs in at{" "}
                <code className="rounded bg-emerald-100/80 px-1.5 py-0.5 font-mono text-[12px] dark:bg-emerald-900/50">
                  /admin-login
                </code>
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-background px-3 py-1 text-[12.5px] font-semibold text-emerald-800 dark:border-emerald-800 dark:text-emerald-300">
            <ShieldCheck className="size-3.5" />
            Doctor role active
          </span>
        </div>

        <div className="space-y-3 rounded-2xl border border-border/80 bg-slate-50/60 p-4 sm:p-5 dark:bg-slate-900/40">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-emerald-700 shadow-2xs dark:text-emerald-400">
              <KeyRound className="size-4" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[14px] font-bold text-foreground">
                  Reset doctor password
                </span>
                <span className="inline-flex items-center rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                  Optional
                </span>
              </div>
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                Leave blank to keep the current password. Setting a new password signs out active sessions immediately.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <KeyRound
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                autoComplete="new-password"
                className="doctor-unstyled-input h-11 w-full rounded-xl border border-border bg-card pr-11 pl-11 font-mono text-[14px] text-foreground shadow-2xs transition placeholder:font-sans placeholder:text-muted-foreground/75 focus:border-emerald-600 focus:outline-none focus:ring-3 focus:ring-emerald-600/15"
                maxLength={128}
                name="resetPassword"
                onChange={(event) => {
                  setPasswordValue(event.target.value);
                  setCopied(false);
                }}
                placeholder="Enter a new password (min 8 chars) or click Generate"
                type={showPassword ? "text" : "password"}
                value={passwordValue}
              />
              <button
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute top-1/2 right-2.5 inline-flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                onClick={() => setShowPassword((prev) => !prev)}
                type="button"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/75 px-4 !text-[13px] !font-semibold !leading-none text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950/80"
                onClick={handleGenerate}
                type="button"
              >
                <Sparkles className="size-4" />
                Generate
              </button>
              {passwordValue ? (
                <>
                  <button
                    className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 !text-[13px] !font-semibold !leading-none text-foreground transition hover:bg-secondary"
                    onClick={handleCopy}
                    type="button"
                  >
                    {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                  <button
                    aria-label="Clear new password"
                    className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition hover:bg-secondary hover:text-rose-600"
                    onClick={() => {
                      setPasswordValue("");
                      setCopied(false);
                    }}
                    title="Clear new password"
                    type="button"
                  >
                    <X className="size-4" />
                  </button>
                </>
              ) : null}
            </div>
          </div>

          {passwordValue ? (() => {
            const strength = getPasswordStrength(passwordValue);
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[12px]">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-semibold ${strength.className}`}
                >
                  {strength.label}
                </span>
                <span className="text-muted-foreground">
                  Will apply once you click <strong className="text-foreground">Save Changes</strong>.
                </span>
              </div>
            );
          })() : null}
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
          <span className="inline-flex items-center gap-1.5 !text-[13.5px] !font-semibold !leading-tight text-foreground">
            <UserPlus className="size-4 text-emerald-700 dark:text-emerald-400" />
            Create login account
          </span>
          <span className="text-[12.5px] font-normal leading-snug text-muted-foreground">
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
          <span className="inline-flex items-center gap-1.5 !text-[13.5px] !font-semibold !leading-tight text-foreground">
            <Link2 className="size-4 text-sky-700 dark:text-sky-400" />
            Link existing user
          </span>
          <span className="text-[12.5px] font-normal leading-snug text-muted-foreground">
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
          <span className="inline-flex items-center gap-1.5 !text-[13.5px] !font-semibold !leading-tight text-foreground">
            <UserX className="size-4 text-muted-foreground" />
            Skip for now
          </span>
          <span className="text-[12.5px] font-normal leading-snug text-muted-foreground">
            Only save public profile without login.
          </span>
        </button>
      </div>

      {/* CREATE mode panel */}
      {accountMode === "CREATE" ? (
        <div className="space-y-4 rounded-xl border border-emerald-200/80 bg-emerald-50/30 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/15">
          <p className="flex items-start gap-2 text-[13px] leading-relaxed text-emerald-950 dark:text-emerald-200">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <span>
              Creates an active login account with the <strong>Doctor</strong> (<code>ASSIGNED</code>) role. The doctor can sign in immediately at{" "}
              <code className="rounded bg-emerald-100/90 px-1.5 py-0.5 font-mono text-[12px] dark:bg-emerald-900/50">
                /admin-login
              </code>
              .
            </span>
          </p>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-[13px] font-semibold text-foreground">
                Login Email{" "}
                <span className="font-normal text-muted-foreground">(optional if Contact Email is filled)</span>
              </span>
              <input
                autoComplete="off"
                className="doctor-unstyled-input h-11 w-full rounded-xl border border-border bg-card px-3.5 text-[14px] text-foreground shadow-2xs transition placeholder:text-muted-foreground/75 focus:border-emerald-600 focus:outline-none focus:ring-3 focus:ring-emerald-600/15"
                maxLength={254}
                name="loginEmail"
                placeholder="doctor@holylife.com (blank = use Contact Email)"
                type="email"
              />
            </label>

            <div className="space-y-1.5">
              <label className="block text-[13px] font-semibold text-foreground" htmlFor="doctor-login-password">
                Login Password <span className="text-rose-600">*</span>
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <KeyRound
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    autoComplete="new-password"
                    className="doctor-unstyled-input h-11 w-full rounded-xl border border-border bg-card pr-11 pl-11 font-mono text-[14px] text-foreground shadow-2xs transition placeholder:font-sans placeholder:text-muted-foreground/75 focus:border-emerald-600 focus:outline-none focus:ring-3 focus:ring-emerald-600/15"
                    id="doctor-login-password"
                    maxLength={128}
                    name="loginPassword"
                    onChange={(event) => {
                      setPasswordValue(event.target.value);
                      setCopied(false);
                    }}
                    placeholder="Enter password (min 8 chars) or Generate"
                    required
                    type={showPassword ? "text" : "password"}
                    value={passwordValue}
                  />
                  <button
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute top-1/2 right-2.5 inline-flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                    onClick={() => setShowPassword((prev) => !prev)}
                    type="button"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                <button
                  className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/75 px-4 !text-[13px] !font-semibold !leading-none text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                  onClick={handleGenerate}
                  type="button"
                >
                  <Sparkles className="size-4" />
                  Generate
                </button>
                {passwordValue ? (
                  <button
                    className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 !text-[13px] !font-semibold !leading-none text-foreground transition hover:bg-secondary"
                    onClick={handleCopy}
                    type="button"
                  >
                    {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                ) : null}
              </div>
              {passwordValue ? (() => {
                const strength = getPasswordStrength(passwordValue);
                return (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[12px]">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-semibold ${strength.className}`}
                    >
                      {strength.label}
                    </span>
                    <span className="text-muted-foreground">Copy and share securely with the doctor.</span>
                  </div>
                );
              })() : (
                <p className="text-[12.5px] text-muted-foreground">
                  Save or copy this password to share securely with the doctor.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* LINK mode panel */}
      {accountMode === "LINK" ? (
        <div className="space-y-3 rounded-xl border border-sky-200/80 bg-sky-50/40 p-4 dark:border-sky-900/50 dark:bg-sky-950/20">
          <p className="text-[13px] leading-relaxed text-sky-950 dark:text-sky-200">
            Select an existing active user account. Holy Life will attach the <strong>Doctor</strong> (<code>ASSIGNED</code>) role and link it to this profile.
          </p>
          <label className="block space-y-1.5">
            <span className="text-[13px] font-semibold text-foreground">
              Existing user account <span className="text-rose-600">*</span>
            </span>
            <select
              className="doctor-unstyled-input h-11 w-full rounded-xl border border-input bg-background px-3.5 text-[14.5px] text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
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
            <p className="text-[12.5px] text-amber-800 dark:text-amber-300">
              No unlinked active users found. Choose &ldquo;Create login account&rdquo; instead.
            </p>
          ) : null}
        </div>
      ) : null}

      {/* NONE mode panel */}
      {accountMode === "NONE" ? (
        <div className="rounded-xl border border-dashed border-border bg-secondary/25 px-4 py-3.5 text-[13px] leading-relaxed text-muted-foreground">
          {mode === "create"
            ? "Creates only the public doctor profile. You can create or link a login account later from the doctor's profile page."
            : "Existing login status will remain unchanged. Select \"Create login account\" or \"Link existing user\" anytime to enable portal access."}
        </div>
      ) : null}
    </div>
  );
}
