"use client";

import { FormEvent, useState } from "react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ErrorState } from "@/components/admin/ErrorState";
import { LoadingSkeleton } from "@/components/admin/LoadingSkeleton";
import { StatusBadge, type BadgeVariant } from "@/components/admin/StatusBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Select } from "@/components/ui/Select";
import {
  useInviteOperator,
  useRemoveMember,
  useRevokeInvitation,
  useTeamCampuses,
  useTeamInvitations,
  useTeamMembers,
} from "@/hooks/admin/use-admin-team";
import { useAdminSession } from "@/lib/admin/admin-auth-context";
import { formatDateTime, isValidEmail } from "@/lib/utils";
import {
  ROLE_LABELS,
  type InvitableRole,
  type InvitationStatus,
  type TeamInvitation,
  type TeamMember,
} from "@/services/admin/team.api";

const STATUS_VARIANT: Record<InvitationStatus, BadgeVariant> = {
  pending: "warning",
  accepted: "success",
  revoked: "neutral",
  expired: "neutral",
};

const th = "px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-kampmax-text-secondary";
const td = "px-3 py-2.5 text-sm text-kampmax-text";

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-kampmax-border bg-white">
      <div className="border-b border-kampmax-border px-4 py-3">
        <h2 className="text-sm font-semibold text-kampmax-text">{title}</h2>
        {hint && <p className="mt-0.5 text-xs text-kampmax-text-secondary">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export default function AdminTeamPage() {
  const { admin } = useAdminSession();
  const members = useTeamMembers();
  const removeMember = useRemoveMember();
  const invitations = useTeamInvitations();
  const invite = useInviteOperator();
  const campuses = useTeamCampuses();
  const revoke = useRevokeInvitation();

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InvitableRole>("ADMIN");
  const [campusId, setCampusId] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [campusError, setCampusError] = useState<string | undefined>();
  const [confirmInvite, setConfirmInvite] = useState(false);
  const [toRevoke, setToRevoke] = useState<TeamInvitation | null>(null);
  const [toRemove, setToRemove] = useState<TeamMember | null>(null);
  const [removePassword, setRemovePassword] = useState("");
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (!isValidEmail(email.trim())) {
      setEmailError("Enter the email of an existing Kampmax account.");
      return;
    }
    setEmailError(undefined);
    if (role === "CAMPUS_ADMIN" && !campusId) {
      setCampusError("Choose the campus this person will run.");
      return;
    }
    setCampusError(undefined);
    setConfirmInvite(true);
  }

  async function sendInvite() {
    try {
      await invite.mutateAsync({
        email: email.trim(),
        role,
        campusId: role === "CAMPUS_ADMIN" ? campusId : undefined,
      });
      setNotice({
        tone: "ok",
        text: `Invitation sent to ${email.trim()}. They have 48 hours to accept from the email.`,
      });
      setEmail("");
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Couldn't send the invitation." });
    } finally {
      setConfirmInvite(false);
    }
  }

  function closeRemove() {
    setToRemove(null);
    setRemovePassword("");
    setRemoveError(null);
  }

  async function confirmRemove() {
    if (!toRemove) return;
    if (!removePassword) {
      setRemoveError("Enter your password to confirm.");
      return;
    }
    try {
      await removeMember.mutateAsync({ id: toRemove.id, password: removePassword });
      setNotice({ tone: "ok", text: `${toRemove.name || toRemove.email} was removed from the team and signed out.` });
      closeRemove();
    } catch (error) {
      setRemoveError(error instanceof Error ? error.message : "Couldn't remove them.");
    }
  }

  async function cancelInvite() {
    if (!toRevoke) return;
    try {
      await revoke.mutateAsync(toRevoke.id);
      setNotice({ tone: "ok", text: `Invitation for ${toRevoke.email} cancelled.` });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Couldn't cancel the invitation." });
    } finally {
      setToRevoke(null);
    }
  }

  return (
    <>
      <AdminPageHeader
        title="Team & Invitations"
        description="Admins and Super Admins can see and act on other people's orders, wallets and payouts. A Campus Admin sees one campus's people and moderates that campus's feed, nothing else. Someone joins only when you invite their Kampmax account and they accept."
      />

      <div className="space-y-4">
        <Section
          title="Invite someone"
          hint="They must already have a Kampmax account. We email the invitation to that account's address, and nothing changes until they accept with their own password."
        >
          <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-[1fr_200px_auto] sm:items-end">
            <Input
              label="Account email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={emailError}
              autoComplete="off"
              placeholder="name@example.com"
            />
            <Select
              label="Role"
              value={role}
              onChange={(e) => setRole(e.target.value as InvitableRole)}
            >
              <option value="ADMIN">{ROLE_LABELS.ADMIN}</option>
              <option value="SUPER_ADMIN">{ROLE_LABELS.SUPER_ADMIN}</option>
              <option value="CAMPUS_ADMIN">{ROLE_LABELS.CAMPUS_ADMIN}</option>
            </Select>
            {role === "CAMPUS_ADMIN" && (
              <div className="sm:col-span-3">
                <Select
                  label="Campus"
                  value={campusId}
                  onChange={(e) => setCampusId(e.target.value)}
                  placeholder={campuses.isPending ? "Loading campuses…" : "Choose a campus"}
                  error={campusError}
                  hint="A Campus Admin sees the people on this campus and moderates its feed (posts, comments, events, reports, announcements, polls). They cannot see money, orders or other campuses."
                >
                  {(campuses.data ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <button
              type="submit"
              disabled={invite.isPending}
              className="inline-flex h-10 items-center justify-center rounded-md bg-kampmax-blue px-4 text-sm font-medium text-white transition-colors hover:bg-kampmax-blue-dark disabled:opacity-60"
            >
              Send invitation
            </button>
          </form>
          {notice && (
            <p
              role="status"
              className={
                notice.tone === "ok"
                  ? "border-t border-kampmax-border px-4 py-2.5 text-sm text-kampmax-success"
                  : "border-t border-kampmax-border px-4 py-2.5 text-sm text-kampmax-error"
              }
            >
              {notice.text}
            </p>
          )}
        </Section>

        <Section title="Current team" hint="Everyone who can sign in to this console.">
          {members.isPending ? (
            <LoadingSkeleton variant="cards" rows={2} />
          ) : members.isError ? (
            <ErrorState onRetry={() => void members.refetch()} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead className="border-b border-kampmax-border bg-kampmax-bg/60">
                  <tr>
                    <th className={th}>Name</th>
                    <th className={th}>Role</th>
                    <th className={th}>Authenticator</th>
                    <th className={th}>Last sign-in</th>
                    <th className={th}>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-kampmax-border">
                  {members.data.map((m) => (
                    <tr key={m.id}>
                      <td className={td}>
                        <div className="font-medium">{m.name || m.email}</div>
                        <div className="text-xs text-kampmax-text-secondary">{m.email}</div>
                      </td>
                      <td className={td}>
                        {ROLE_LABELS[m.role]}
                        {m.campusName && (
                          <div className="text-xs text-kampmax-text-secondary">{m.campusName}</div>
                        )}
                      </td>
                      <td className={td}>
                        <StatusBadge
                          variant={m.mfaEnabled ? "success" : "warning"}
                          label={m.mfaEnabled ? "Set up" : "Not set up yet"}
                        />
                      </td>
                      <td className={td}>{m.lastLoginAt ? formatDateTime(m.lastLoginAt) : "Never"}</td>
                      <td className={td}>
                        {m.id === admin?.id ? (
                          <span className="text-xs text-kampmax-text-secondary">You</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setToRemove(m)}
                            className="text-sm font-medium text-kampmax-error hover:underline"
                          >
                            Remove
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        <Section title="Invitations" hint="The latest 100. Links stop working after 48 hours.">
          {invitations.isPending ? (
            <LoadingSkeleton variant="cards" rows={2} />
          ) : invitations.isError ? (
            <ErrorState onRetry={() => void invitations.refetch()} />
          ) : invitations.data.length === 0 ? (
            <p className="px-4 py-6 text-sm text-kampmax-text-secondary">No invitations yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead className="border-b border-kampmax-border bg-kampmax-bg/60">
                  <tr>
                    <th className={th}>Person</th>
                    <th className={th}>Role</th>
                    <th className={th}>Status</th>
                    <th className={th}>Invited by</th>
                    <th className={th}>Sent</th>
                    <th className={th}>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-kampmax-border">
                  {invitations.data.map((inv) => (
                    <tr key={inv.id}>
                      <td className={td}>
                        <div className="font-medium">{inv.name || inv.email}</div>
                        <div className="text-xs text-kampmax-text-secondary">{inv.email}</div>
                      </td>
                      <td className={td}>
                        {ROLE_LABELS[inv.role]}
                        {inv.campusName && (
                          <div className="text-xs text-kampmax-text-secondary">{inv.campusName}</div>
                        )}
                      </td>
                      <td className={td}>
                        <StatusBadge variant={STATUS_VARIANT[inv.status]} label={inv.status} />
                      </td>
                      <td className={td}>{inv.invitedBy}</td>
                      <td className={td}>{formatDateTime(inv.createdAt)}</td>
                      <td className={td}>
                        {inv.status === "pending" && (
                          <button
                            type="button"
                            onClick={() => setToRevoke(inv)}
                            className="text-sm font-medium text-kampmax-error hover:underline"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      </div>

      <ConfirmDialog
        open={confirmInvite}
        title={`Invite ${email.trim()} as ${ROLE_LABELS[role]}?`}
        body={
          role === "SUPER_ADMIN"
            ? "A Super Admin can change roles, invite more people and act on everyone's money. We will email the invitation to this account."
            : role === "CAMPUS_ADMIN"
              ? "A Campus Admin sees the people on one campus and moderates its campus feed. We will email the invitation to this account."
              : "An Admin can see and act on other people's orders, wallets and payouts. We will email the invitation to this account."
        }
        confirmLabel="Send invitation"
        pending={invite.isPending}
        onConfirm={() => void sendInvite()}
        onCancel={() => setConfirmInvite(false)}
      />
      <ConfirmDialog
        open={toRemove !== null}
        title={toRemove ? `Remove ${toRemove.name || toRemove.email} from the team?` : "Remove from the team?"}
        body="They lose access to the console straight away and are signed out everywhere. Their normal Kampmax account stays as it is, and you can invite them again later."
        confirmLabel="Remove from team"
        destructive
        pending={removeMember.isPending}
        onConfirm={() => void confirmRemove()}
        onCancel={closeRemove}
      >
        <div className="mt-3">
          <PasswordInput
            label="Your password"
            value={removePassword}
            onChange={(e) => setRemovePassword(e.target.value)}
            autoComplete="current-password"
            error={removeError ?? undefined}
          />
        </div>
      </ConfirmDialog>
      <ConfirmDialog
        open={toRevoke !== null}
        title="Cancel this invitation?"
        body={toRevoke ? `The link sent to ${toRevoke.email} will stop working.` : ""}
        confirmLabel="Cancel invitation"
        cancelLabel="Keep it"
        destructive
        pending={revoke.isPending}
        onConfirm={() => void cancelInvite()}
        onCancel={() => setToRevoke(null)}
      />
    </>
  );
}
