"use client";

// The page an invited person lands on from the email. They have no account
// yet, so it stands alone (the shell skips its sign-in check for this route).
// Choosing a password here creates their team account; the token from the link
// is what proves the invitation is theirs.

import { FormEvent, useState } from "react";
import { Link } from "@/lib/admin/nav";
import { useSearchParams } from "@/lib/admin/nav";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { PasswordStrengthMeter } from "@/components/auth/PasswordStrengthMeter";
import { Logo } from "@/components/ui/Logo";
import { validatePasswordPolicy } from "@/services/auth";
import { ROLE_LABELS, teamService, type InvitableRole } from "@/services/admin/team.api";

export function AcceptInviteForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ role: InvitableRole; email: string } | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const problem = validatePasswordPolicy(password);
    if (problem) {
      setError(problem);
      return;
    }
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      setCreated(await teamService.accept({ token, password }));
      setPassword("");
      setConfirm("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't set up the account.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-kampmax-bg p-4">
      <div className="w-full max-w-sm rounded-lg border border-kampmax-border bg-white p-6 shadow-sm">
        <Logo />
        {created ? (
          <>
            <h1 className="mt-5 text-base font-semibold text-kampmax-text">
              Your {ROLE_LABELS[created.role]} account is ready
            </h1>
            <p className="mt-1 text-sm text-kampmax-text-secondary">
              Sign in to the admin console with <span className="font-medium text-kampmax-text">{created.email}</span> and
              the password you just chose. The first time, you will be asked to set up an authenticator app. Have one
              ready on your phone.
            </p>
            <Link
              href="/admin/login"
              className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-md bg-kampmax-blue text-sm font-medium text-white transition-colors hover:bg-kampmax-blue-dark"
            >
              Go to sign-in
            </Link>
          </>
        ) : !token ? (
          <>
            <h1 className="mt-5 text-base font-semibold text-kampmax-text">Invitation link incomplete</h1>
            <p className="mt-1 text-sm text-kampmax-text-secondary">
              Open the link from the invitation email again. If it keeps failing, ask a Super Admin to send a new one.
            </p>
          </>
        ) : (
          <form onSubmit={onSubmit} noValidate>
            <h1 className="mt-5 text-base font-semibold text-kampmax-text">Set up your admin account</h1>
            <p className="mt-1 text-sm text-kampmax-text-secondary">
              You were invited to run the Kampmax admin console. This role can see and act on other people&apos;s
              orders, wallets and payouts. Choose a password to create your account.
            </p>
            <div className="mt-4 space-y-3">
              <PasswordInput
                label="New password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
              />
              <PasswordStrengthMeter password={password} confirmPassword={confirm} />
              <PasswordInput
                label="Confirm password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                error={error ?? undefined}
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-md bg-kampmax-blue text-sm font-medium text-white transition-colors hover:bg-kampmax-blue-dark disabled:opacity-60"
            >
              {submitting ? "Creating your account…" : "Create account"}
            </button>
            <p className="mt-3 text-[11px] leading-relaxed text-kampmax-text-secondary">
              Did not expect this? Close the page. No account is created unless you choose a password.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
