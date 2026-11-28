/**
 * How the seller's order list reads, the same as the mobile app's (mobile lib/vendor-orders and vendor-orders-view):
 * where it opens, the "to handle" number, the one-tap next step, and the empty states. Pure.
 */

import type { VendorFulfillmentStatus, VendorOrderCounts, VendorPaymentStatus } from "@/types/vendor-orders";

type Filter = VendorFulfillmentStatus | "all";

/** New, accepted and being prepared: what the seller still has to move. */
const URGENT = ["pending", "accepted", "processing"] as const;

/** The "To handle" tile: how many, and the first tab that has some. */
export function toHandle(counts: VendorOrderCounts): { total: number; filter: Filter | null } {
  const total = URGENT.reduce((n, s) => n + counts[s === "accepted" ? "accepted" : s], 0);
  const filter = URGENT.find((s) => counts[s] > 0) ?? null;
  return { total, filter };
}

/** Opens on new orders when there are some, otherwise on everything. */
export const defaultOrderFilter = (counts: VendorOrderCounts | undefined): Filter => ((counts?.pending ?? 0) > 0 ? "pending" : "all");

/** A paid order nobody has accepted yet: it is highlighted so it is not missed. */
export const isFresh = (o: { fulfillmentStatus: VendorFulfillmentStatus; paymentStatus: VendorPaymentStatus }) => o.fulfillmentStatus === "pending" && o.paymentStatus === "paid";

export type QuickStep = { key: "accept" | "process" | "ship"; label: string };

/**
 * The step a row can take in one tap: accept, start preparing, send. Delivering (it releases the money) and
 * cancelling (it needs a reason) stay on the order page.
 */
export function quickStep(o: { fulfillmentStatus: VendorFulfillmentStatus; paymentStatus: VendorPaymentStatus }): QuickStep | null {
  if (o.paymentStatus !== "paid") return null;
  if (o.fulfillmentStatus === "pending") return { key: "accept", label: "Accept order" };
  if (o.fulfillmentStatus === "accepted") return { key: "process", label: "Start preparing" };
  if (o.fulfillmentStatus === "processing") return { key: "ship", label: "Mark as on the way" };
  return null;
}

const LOWER: Partial<Record<VendorFulfillmentStatus, string>> = {
  pending: "new", accepted: "accepted", processing: "preparing", shipped: "on the way", delivered: "delivered", cancelled: "cancelled",
};

/** The empty list, saying what to do next. */
export function ordersEmpty(filter: Filter, search: string): { title: string; text: string; seeAll: boolean } {
  if (search) return { title: `No orders match "${search}"`, text: "Check the spelling, or search by the order number.", seeAll: false };
  if (filter === "all") return { title: "No orders yet", text: "When someone buys from your store, the order shows up here. Adding photos and a clear price helps.", seeAll: false };
  return { title: `No ${LOWER[filter] ?? ""} orders`, text: "Orders move here as you work through them.", seeAll: true };
}

/** Asked before marking delivered, because it releases the buyer's payment. */
export const DELIVER_CONFIRM =
  "Marking this delivered releases the buyer's payment to you. Only do it once the buyer has the order. If they say they didn't get it, they can open a dispute and your payout can be held.";

/** What a cancellation does, said before it happens. */
export const CANCEL_NOTE = "The buyer is refunded and the items go back into stock. The buyer sees your reason.";

/** The earnings line for the order's state. */
export function earningsLabel(status: VendorFulfillmentStatus): string {
  if (status === "delivered" || status === "completed") return "Paid out to you";
  if (status === "cancelled") return "You would have received";
  return "You receive when delivered";
}

/** A failed status change in plain words: unclear outcomes say to check first; refusals give the server's reason. */
export function orderChangeError(e: unknown): string {
  const status = (e as { status?: number } | null)?.status;
  const text = e instanceof Error ? e.message.trim() : "";
  if (status === undefined || status >= 500) return "We couldn't confirm that change. Refresh and check the order before trying again.";
  if (status === 403) return "You can't change this order.";
  if (status === 404) return "This order is no longer available.";
  return text && text.length <= 160 ? text : "That change wasn't accepted.";
}
