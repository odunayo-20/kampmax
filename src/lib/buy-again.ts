/**
 * "Buy again", the mobile app's words (mobile lib/buy-again): each item goes back into the cart at today's price, and
 * anything that can't be added (sold out, removed) is named instead of quietly missing. Pure.
 */

export interface BuyAgainResult {
  added: number;
  failed: { title: string; reason: string }[];
}

export function buyAgainSummary(r: BuyAgainResult): { title: string; text: string; goToCart: boolean } {
  const missed = r.failed.map((f) => `${f.title}: ${f.reason}`).join("\n");
  if (r.failed.length === 0) return { title: "Added to your cart", text: "", goToCart: true };
  if (r.added === 0) return { title: "These items can't be bought again", text: missed, goToCart: false };
  return { title: `${r.added} of ${r.added + r.failed.length} items added`, text: `Not added:\n${missed}`, goToCart: true };
}

/** A cart refusal in a few plain words (sold out, removed, ...), never the raw server text when it is long. */
export function buyAgainReason(error: unknown): string {
  const status = (error as { status?: number } | null)?.status;
  if (status === 404) return "no longer sold";
  const message = (error as { message?: string } | null)?.message?.trim();
  if (message && message.length <= 80) return message;
  return "couldn't be added";
}
