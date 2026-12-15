"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Gift, Loader2, Users } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Button } from "@/components/atoms/Button";
import { useAuth } from "@/lib/auth-context";
import { formatNaira } from "@/lib/utils";
import {
  CREDIT_RULE,
  cleanInviteCode,
  friendGift,
  inviteMessage,
  inviteStatusText,
  inviteUrl,
  shareTargets,
} from "@/lib/referrals";
import { attachInviteCode, fetchInvites, fetchReferralOverview } from "@/services/referrals";

/** Invite friends: my code, how the credit works, who joined, and a box for a friend's code. */
export default function InvitePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { status } = useAuth();
  const signedIn = status === "authenticated";

  const overview = useQuery({ queryKey: ["referrals", "me"], queryFn: fetchReferralOverview, enabled: signedIn, retry: false });
  const invites = useQuery({ queryKey: ["referrals", "invites"], queryFn: fetchInvites, enabled: signedIn, retry: false });
  const attach = useMutation({
    mutationFn: attachInviteCode,
    onSuccess: () => {
      setTyped("");
      void queryClient.invalidateQueries({ queryKey: ["referrals"] });
    },
  });

  const [typed, setTyped] = useState("");
  const [typedError, setTypedError] = useState<string>();
  const [copied, setCopied] = useState<"link" | "code" | null>(null);

  const o = overview.data;
  const list = invites.data ?? [];
  const gift = o ? friendGift(o) : 0;
  const link = o ? inviteUrl(o.code, window.location.origin) : null;

  async function copy(text: string, what: "link" | "code") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 2500);
    } catch {
      setCopied(null);
    }
  }

  async function share() {
    if (!o) return;
    const text = inviteMessage(o, window.location.origin);
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        /* closed without sharing */
      }
    }
    await copy(text, "link");
  }

  function useCode() {
    const code = cleanInviteCode(typed);
    if (!code) return setTypedError("Enter the code your friend sent you");
    setTypedError(undefined);
    attach.mutate(code);
  }

  return (
    <PageContainer className="space-y-4">
      <Breadcrumbs items={[{ label: "Profile", href: "/profile" }, { label: "Invite friends" }]} />
      <h1 className="text-lg font-bold text-kampmax-text">Invite friends</h1>

      {!signedIn ? (
        <div className="rounded-xl border border-kampmax-border bg-white p-6 text-center">
          <p className="text-sm font-semibold text-kampmax-text">Sign in to see your invite code</p>
          <Button className="mt-4" onClick={() => router.push("/login?next=/profile/invite")}>
            Sign in
          </Button>
        </div>
      ) : overview.isPending ? (
        <div className="flex justify-center py-12" role="status" aria-label="Loading your invites">
          <Loader2 className="h-6 w-6 animate-spin text-kampmax-blue" />
        </div>
      ) : overview.isError || !o ? (
        <div role="alert" className="rounded-xl border border-kampmax-border bg-white p-6 text-center">
          <p className="text-sm font-semibold text-kampmax-text">{overview.error?.message ?? "Could not load your invites."}</p>
          <Button className="mt-4" variant="outline" onClick={() => void overview.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <section className="space-y-3 rounded-xl bg-primary-700 p-5 text-white">
            <Gift className="h-7 w-7" />
            <h2 className="text-xl font-extrabold">{o.enabled ? "Give a friend credit, get credit" : "Invites open soon"}</h2>
            <p className="text-sm leading-5">
              {o.enabled
                ? `Your friend gets ${gift > 0 ? formatNaira(gift) : "credit"} after their first purchase, and so do you.`
                : "You can already share your code. Rewards start when invites open."}
            </p>
            <p aria-label={`Your invite code ${o.code}`} className="inline-block select-all rounded-lg bg-white px-3 py-2 text-lg font-extrabold tracking-wider text-primary-700">
              {o.code}
            </p>
            {link && (
              <p aria-label={`Your invite link ${link}`} className="select-all break-all text-xs">
                {link}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => void share()} aria-label="Share my invite code">
                Share my code
              </Button>
              {link && (
                <Button variant="secondary" onClick={() => void copy(link, "link")} aria-label="Copy my invite link">
                  {copied === "link" ? "Link copied" : "Copy link"}
                </Button>
              )}
            </div>
            <div className="border-t border-white/20 pt-3">
              <p className="mb-2 text-xs font-semibold">Send it on</p>
              <div className="flex flex-wrap gap-2">
                {shareTargets(o, window.location.origin).map((t) => (
                  <a
                    key={t.id}
                    href={t.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center rounded-md bg-white/15 px-3 text-xs font-semibold text-white hover:bg-white/25"
                  >
                    {t.label}
                  </a>
                ))}
              </div>
            </div>
          </section>

          <div className="grid grid-cols-3 gap-2">
            <Stat label="Joined" value={String(o.stats.invited)} />
            <Stat label="Waiting" value={String(o.stats.waiting)} />
            <Stat label="Credit earned" value={formatNaira(o.earned)} />
          </div>
          <p className="text-xs leading-[18px] text-kampmax-text-secondary">
            {CREDIT_RULE} You have {formatNaira(o.creditBalance)} to spend.
          </p>

          <section className="rounded-xl border border-kampmax-border bg-white p-4">
            <h2 className="text-sm font-bold text-kampmax-text">Who joined</h2>
            <p className="mb-2 text-xs text-kampmax-text-secondary">Credit is paid about a week after their first purchase, if it stands.</p>
            {invites.isPending ? (
              <p className="text-xs text-kampmax-text-secondary">Loading…</p>
            ) : list.length === 0 ? (
              <div className="flex flex-col items-center py-6 text-center">
                <Users className="mb-2 h-6 w-6 text-kampmax-text-secondary" />
                <p className="text-sm font-semibold text-kampmax-text">No one yet</p>
                <p className="text-xs text-kampmax-text-secondary">Share your code in your hostel and class group chats.</p>
              </div>
            ) : (
              <ul className="divide-y divide-kampmax-border">
                {list.map((invite) => (
                  <li key={invite.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="text-sm font-bold text-kampmax-text">{invite.firstName}</span>
                    <span className={invite.status === "REWARDED" ? "text-xs font-bold text-success-600" : "text-xs text-kampmax-text-secondary"}>
                      {inviteStatusText(invite)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {o.enabled && !o.referredBy && (
            <section className="space-y-3 rounded-xl border border-kampmax-border bg-white p-4">
              <div>
                <h2 className="text-sm font-bold text-kampmax-text">Have a friend&apos;s code?</h2>
                <p className="text-xs text-kampmax-text-secondary">Add it in your first days, before your first purchase.</p>
              </div>
              <label className="block text-xs font-semibold text-kampmax-text" htmlFor="invite-code">
                Invite code
              </label>
              <input
                id="invite-code"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoCapitalize="characters"
                autoCorrect="off"
                placeholder="KAMP-1A2B3C4D"
                className="h-10 w-full rounded-md border border-kampmax-border px-3 text-sm uppercase outline-none focus:border-kampmax-blue"
              />
              {typedError && <p className="text-xs text-kampmax-error">{typedError}</p>}
              <Button onClick={useCode} disabled={attach.isPending}>
                {attach.isPending ? "Checking…" : "Use this code"}
              </Button>
              {attach.isError && (
                <p role="alert" className="text-xs text-kampmax-error">
                  {attach.error.message}
                </p>
              )}
            </section>
          )}
          {o.referredBy && (
            <p className="text-xs leading-[18px] text-kampmax-text-secondary">
              You joined with a friend&apos;s code. Your credit arrives after your first purchase.
            </p>
          )}
        </>
      )}
    </PageContainer>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-kampmax-border bg-white p-3">
      <p className="text-lg font-extrabold text-kampmax-text">{value}</p>
      <p className="text-xs text-kampmax-text-secondary">{label}</p>
    </div>
  );
}
