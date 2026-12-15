import { formatNaira } from "@/lib/utils";

/** What the server says about the signed-in person's invites. */
export interface ReferralOverview {
  enabled: boolean;
  code: string;
  /** What a friend gets on their first purchase, by kind. */
  rewards: { marketplace: number; freelance: number };
  /** True once this person has entered someone's code. */
  referredBy: boolean;
  stats: { invited: number; waiting: number; rewarded: number };
  /** Credit earned so far. */
  earned: number;
  /** Credit that can be spent now. */
  creditBalance: number;
  /** The largest share of an order credit may pay for, in percent. */
  maxCreditPercent: number;
}

export type InviteStatus = "PENDING" | "HOLDING" | "REWARDED" | "REJECTED" | "EXPIRED";

export interface Invite {
  id: string;
  firstName: string;
  status: InviteStatus;
  /** Credit the inviter got for this friend; 0 until it is paid. */
  reward: number;
  attachedAt: string;
}

/** A typed or pasted code, tidied. Null when it cannot be a code. */
export function cleanInviteCode(text: string): string | null {
  const code = text.trim().toUpperCase();
  return /^[A-Z0-9-]{4,20}$/.test(code) ? code : null;
}

/** Where an invite link lands: the sign-up page with the code filled in. Null for a code that is not a plain code. */
export function inviteUrl(code: string, origin: string): string | null {
  return /^[A-Za-z0-9_-]+$/.test(code ?? "") ? `${origin.replace(/\/+$/, "")}/register?ref=${code}` : null;
}

/** The biggest gift a friend can get on their first purchase. */
export function friendGift(overview: Pick<ReferralOverview, "rewards">): number {
  return Math.max(overview.rewards.marketplace, overview.rewards.freelance);
}

/** The text that is shared: what the friend gets, the code, and the sign-up link. */
export function inviteMessage(overview: Pick<ReferralOverview, "code" | "rewards">, origin: string): string {
  const gift = friendGift(overview);
  const offer = gift > 0 ? `Join me on Kampmax and get ${formatNaira(gift)} credit after your first purchase.` : "Join me on Kampmax.";
  const link = inviteUrl(overview.code, origin);
  return `${offer} Use my code ${overview.code} when you sign up.${link ? `\n${link}` : ""}`;
}

export interface ShareTarget {
  id: string;
  label: string;
  href: string;
}

/**
 * One-tap share links for the platforms that have a web share address. Instagram, TikTok and
 * Snapchat have none, so on a phone "Share my code" opens the phone's own share sheet for those.
 */
export function shareTargets(overview: Pick<ReferralOverview, "code" | "rewards">, origin: string): ShareTarget[] {
  const link = inviteUrl(overview.code, origin) ?? origin;
  const message = inviteMessage(overview, origin);
  const gift = friendGift(overview);
  const headline = gift > 0 ? `Join me on Kampmax and get ${formatNaira(gift)} credit` : "Join me on Kampmax";
  const text = encodeURIComponent(message);
  const u = encodeURIComponent(link);
  const lead = encodeURIComponent(`${headline}. Use my code ${overview.code} when you sign up.`);
  return [
    { id: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${text}` },
    { id: "telegram", label: "Telegram", href: `https://t.me/share/url?url=${u}&text=${lead}` },
    { id: "x", label: "X", href: `https://twitter.com/intent/tweet?text=${lead}&url=${u}` },
    { id: "facebook", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { id: "linkedin", label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { id: "email", label: "Email", href: `mailto:?subject=${encodeURIComponent(headline)}&body=${text}` },
    { id: "sms", label: "SMS", href: `sms:?&body=${text}` },
  ];
}

const STATUS_TEXT: Record<InviteStatus, string> = {
  PENDING: "Joined. Waiting for their first purchase",
  HOLDING: "First purchase made. Credit is on its way",
  REWARDED: "Credit earned",
  REJECTED: "Didn't qualify",
  EXPIRED: "Ran out of time",
};

export function inviteStatusText(invite: Pick<Invite, "status" | "reward">): string {
  return invite.status === "REWARDED" && invite.reward > 0 ? `You earned ${formatNaira(invite.reward)}` : (STATUS_TEXT[invite.status] ?? "");
}

/** The one line that says what a person's credit can and cannot do. */
export const CREDIT_RULE = "Kampmax credit pays part of an order. It cannot be withdrawn and it expires.";
