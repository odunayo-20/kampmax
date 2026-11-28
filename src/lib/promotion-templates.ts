/**
 * Ready-made promotions, the same five the mobile app offers (mobile lib/vendor-promotion-templates). Each fills in
 * the offer, who it is for and how long it runs; the seller can change anything before saving. Pure.
 */

import type { VendorPromotionInput } from "@/types/vendor-promotions";

export type TemplateId = "weekend" | "big-orders" | "welcome" | "winback" | "flash";

interface Preset extends Omit<VendorPromotionInput, "startsAt" | "endsAt" | "productIds" | "stackable"> {
  startInDays: number;
  runDays: number;
}

export const PROMOTION_TEMPLATES: { id: TemplateId; label: string; blurb: string; preset: Preset }[] = [
  { id: "weekend", label: "Weekend sale", blurb: "10% off everything for 3 days. Easy and works for any store.", preset: { title: "Weekend sale", description: "", discountType: "percentage", discountValue: 10, scope: "all_products", eligibility: "all_customers", startInDays: 0, runDays: 3 } },
  { id: "big-orders", label: "Bigger baskets", blurb: "₦500 off orders of ₦5,000 or more. Lifts the size of each order.", preset: { title: "₦500 off bigger orders", description: "", discountType: "fixed_amount", discountValue: 500, scope: "minimum_order", minOrderAmount: 5000, eligibility: "all_customers", startInDays: 0, runDays: 14 } },
  { id: "welcome", label: "Welcome offer", blurb: "10% off for people who have never bought from you. Wins first orders.", preset: { title: "Welcome offer", description: "For first-time customers.", discountType: "percentage", discountValue: 10, scope: "all_products", eligibility: "new_customers", startInDays: 0, runDays: 30 } },
  { id: "winback", label: "We miss you", blurb: "10% off for customers who have bought before. Brings regulars back.", preset: { title: "We miss you", description: "A thank-you for coming back.", discountType: "percentage", discountValue: 10, scope: "all_products", eligibility: "returning_customers", startInDays: 0, runDays: 7 } },
  { id: "flash", label: "Flash sale", blurb: "15% off, limited to the first 20 uses. Creates a reason to buy now.", preset: { title: "Flash sale", description: "", discountType: "percentage", discountValue: 15, scope: "all_products", eligibility: "all_customers", usageLimit: 20, startInDays: 0, runDays: 3 } },
];

export const templateById = (id: string | null | undefined) => PROMOTION_TEMPLATES.find((t) => t.id === id) ?? null;

/** "2026-11-28T09:00" in the browser's time, as the form's date boxes want it. */
const local = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** A template as the form's starting values: dates from now, everything else from the preset. */
export function templateInput(id: string | null | undefined, now: Date = new Date()): Partial<VendorPromotionInput> | null {
  const t = templateById(id);
  if (!t) return null;
  const { startInDays, runDays, ...rest } = t.preset;
  const start = new Date(now.getTime() + startInDays * 86_400_000);
  const end = new Date(start.getTime() + runDays * 86_400_000);
  return { ...rest, startsAt: local(start), endsAt: local(end) };
}
