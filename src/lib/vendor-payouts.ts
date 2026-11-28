/**
 * When a seller can ask for a payout, the same rule as the mobile app (mobile lib/payouts canRequestPayout): a
 * verified bank account and at least the server's minimum available. The backend charges no payout fee. Pure.
 */

export interface PayoutLimits {
  minPayout: number;
  maxPayout: number;
}

const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

export function canRequestPayout(account: { status?: string } | null | undefined, available: number, limits: PayoutLimits): { ok: boolean; reason?: string } {
  if (!account || account.status === "missing") return { ok: false, reason: "Add a bank account to receive payouts." };
  if (account.status !== "verified") return { ok: false, reason: "Your payout account is restricted. Contact support." };
  if (available < limits.minPayout) return { ok: false, reason: `You can withdraw once you have ${naira(limits.minPayout)} available.` };
  return { ok: true };
}

/** Why an amount can't be sent, or null when it can. */
export function payoutAmountProblem(amount: number, available: number, limits: PayoutLimits): string | null {
  if (!(amount > 0)) return "Enter how much to withdraw.";
  if (amount < limits.minPayout) return `The smallest payout is ${naira(limits.minPayout)}.`;
  if (amount > available) return `You have ${naira(available)} available.`;
  if (amount > limits.maxPayout) return `The largest single payout is ${naira(limits.maxPayout)}.`;
  return null;
}

/** Said after a request; payouts can take longer than a day (a new account is held first). */
export const PAYOUT_SENT_NOTE = "Most payouts finish within a day. You can follow it under Payouts.";
