"use client";

// The page an invited person lands on from the email. They are not an operator
// yet, so it stands alone (the shell skips its sign-in check for this route).
// Accepting needs the invitation token from the link and the account's own
// password; the role is granted only when the server accepts both.

import { FormEvent, useState } from "react";
import { Link } from "@/lib/admin/nav";
import { useSearchParams } from "@/lib/admin/nav";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Logo } from "@/components/ui/Logo";
import { ROLE_LABELS, teamService, type InvitableRole } from "@/services/admin/team.api";

export function AcceptInviteForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accepted, setAccepted] = useState<InvitableRole | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!password) {
      setError("Enter your account password.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await teamService.accept({ token, password });
      setAccepted(result.role);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't accept the invitation.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-kampmax-bg p-4">
      <div className="w-full max-w-sm rounded-lg border border-kampmax-border bg-white p-6 shadow-sm">
        <Logo />
        {accepted ? (
          <>
            <h1 className="mt-5 text-base font-semibold text-kampmax-text">
              You are now {ROLE_LABELS[accepted]}
            </h1>
            <p className="mt-1 text-sm text-kampmax-text-secondary">
              Sign in to the admin console with your usual email and password. The first time, you will be
              asked to set up an authenticator app. Have one ready on your phone.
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
            <h1 className="mt-5 text-base font-semibold text-kampmax-text">Accept your invitation</h1>
            <p className="mt-1 text-sm text-kampmax-text-secondary">
              You were invited to run the Kampmax admin console. This role can see and act on other people&apos;s
              orders, wallets and payouts. Confirm with your account password to accept.
            </p>
            <div className="mt-4">
              <PasswordInput
                label="Account password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                error={error ?? undefined}
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-md bg-kampmax-blue text-sm font-medium text-white transition-colors hover:bg-kampmax-blue-dark disabled:opacity-60"
            >
              {submitting ? "Accepting…" : "Accept invitation"}
            </button>
            <p className="mt-3 text-[11px] leading-relaxed text-kampmax-text-secondary">
              Did not expect this? Close the page. Nothing changes unless you accept.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
