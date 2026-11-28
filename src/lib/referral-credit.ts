/**
 * How much Kampmax credit an order can use: the balance, capped at the programme's share of the order. The same sum
 * as the mobile app's creditToUse and the server's own (which decides for real when the order is placed). Pure.
 */
export function creditToUse(balance: number, orderTotal: number, maxPercent: number): number {
  if (!(balance > 0) || !(orderTotal > 0) || !(maxPercent > 0)) return 0;
  const cap = Math.floor(orderTotal * maxPercent) / 100;
  return Math.round(Math.min(balance, cap) * 100) / 100;
}

/** The one line that says what credit can and cannot do (the mobile app's CREDIT_RULE). */
export const CREDIT_RULE = "Kampmax credit pays part of an order. It cannot be withdrawn and it expires.";

/** Where an order is going, for the address's required town line: the campus, or a plain fallback. */
export const orderCity = (campusName: string | null | undefined) => campusName?.trim() || "Campus Area";
