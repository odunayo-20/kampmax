/** Delivery admin: wording, status colours, and turning what is typed into what the API takes. No screens, no network. */

import type { BadgeVariant } from "@/components/admin/StatusBadge";
import type {
  CostBearer,
  DeliveryMethod,
  DeliverySettings,
  DeliveryStatus,
  FailureReason,
  PricingMethod,
} from "@/types/delivery";

/** ₦1,500 or ₦1,500.50 from kobo. */
export function koboToNaira(kobo: number): string {
  const naira = kobo / 100;
  return `₦${naira.toLocaleString("en-NG", { minimumFractionDigits: kobo % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/** What a field holds for a kobo amount ("1500"), or "" when there is none. */
export const nairaField = (kobo: number | null | undefined): string => (kobo == null ? "" : String(kobo / 100));

/** Typed naira to whole kobo. Null for blank; NaN-safe: anything that is not a non-negative amount with up to 2 decimals is undefined. */
export function nairaToKobo(text: string): number | null | undefined {
  const t = text.trim().replace(/[₦,\s]/g, "");
  if (t === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return undefined;
  return Math.round(Number(t) * 100);
}

export const PRICING_LABEL: Record<PricingMethod, string> = {
  legacy_flat: "Seller's own flat fee (as before)",
  distance: "By distance",
};

export const METHOD_LABEL: Record<DeliveryMethod, string> = {
  self_pickup: "Pickup",
  vendor_managed: "Seller delivers",
  kampmax_managed: "Kampmax rider",
};

export const STATUS_LABEL: Record<DeliveryStatus, string> = {
  PENDING: "Pending",
  PREPARING: "Preparing",
  READY: "Ready",
  ASSIGNED: "Assigned",
  PICKED_UP: "Picked up",
  IN_TRANSIT: "On the way",
  DELIVERED: "Delivered",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
};

export const STATUSES = Object.keys(STATUS_LABEL) as DeliveryStatus[];

export function statusVariant(status: DeliveryStatus): BadgeVariant {
  if (status === "DELIVERED") return "success";
  if (status === "FAILED") return "error";
  if (status === "CANCELLED") return "neutral";
  if (status === "READY" || status === "IN_TRANSIT") return "warning";
  return "info";
}

/** The button for a move an admin may make. */
export function moveLabel(from: DeliveryStatus, to: DeliveryStatus): string {
  if (to === "READY" && from === "FAILED") return "Send back to ready";
  if (to === "CANCELLED") return "Cancel delivery";
  if (to === "FAILED") return "Mark failed";
  return `Mark ${STATUS_LABEL[to].toLowerCase()}`;
}

export const FAILURE_LABEL: Record<FailureReason, string> = {
  RECIPIENT_UNREACHABLE: "Buyer couldn't be reached",
  WRONG_ADDRESS: "Wrong address",
  RECIPIENT_REFUSED: "Buyer refused it",
  VENDOR_UNABLE: "Seller could not deliver",
  OTHER: "Another reason",
};

export const SPLIT_REASON_LABEL: Record<string, string> = {
  items_ready_at_different_times: "Items ready at different times",
  separate_pickup_locations: "Items in different places",
  seller_capacity: "Seller can't send everything in one trip",
  student_request: "Buyer asked for it",
  special_handling: "Needs special handling",
  kampmax_operations: "Kampmax operations",
};

export const BEARER_LABEL: Record<CostBearer, string> = {
  vendor: "Seller pays",
  student: "Buyer pays",
  kampmax: "Kampmax pays",
};

export interface SettingsForm {
  pricingMethod: PricingMethod;
  baseFee: string;
  perKm: string;
  minFee: string;
  maxFee: string;
  roundingStep: string;
  roadFactor: string;
  quoteTtlMinutes: string;
  approvalIncreasePercent: string;
  approvalIncreaseFee: string;
  selfPickupEnabled: boolean;
  vendorDeliveryEnabled: boolean;
  purchaseFlowEnabled: boolean;
}

export const settingsToForm = (s: DeliverySettings): SettingsForm => ({
  pricingMethod: s.pricingMethod,
  baseFee: nairaField(s.baseFeeKobo),
  perKm: nairaField(s.perKmKobo),
  minFee: nairaField(s.minFeeKobo),
  maxFee: nairaField(s.maxFeeKobo),
  roundingStep: nairaField(s.roundingStepKobo),
  roadFactor: String(s.roadFactor),
  quoteTtlMinutes: String(s.quoteTtlMinutes),
  approvalIncreasePercent: String(s.approvalIncreasePercent),
  approvalIncreaseFee: nairaField(s.approvalIncreaseKobo),
  selfPickupEnabled: s.selfPickupEnabled,
  vendorDeliveryEnabled: s.vendorDeliveryEnabled,
  purchaseFlowEnabled: s.purchaseFlowEnabled,
});

export type SettingsProblems = Partial<Record<keyof SettingsForm, string>>;

const whole = (t: string) => /^\d+$/.test(t.trim());

/** What is wrong with the form, field by field. Empty when it can be saved. */
export function settingsProblems(f: SettingsForm): SettingsProblems {
  const p: SettingsProblems = {};
  const money: [keyof SettingsForm, string][] = [
    ["baseFee", f.baseFee],
    ["perKm", f.perKm],
    ["minFee", f.minFee],
    ["maxFee", f.maxFee],
    ["roundingStep", f.roundingStep],
    ["approvalIncreaseFee", f.approvalIncreaseFee],
  ];
  for (const [key, text] of money) {
    const k = nairaToKobo(text);
    if (k == null) p[key] = "Enter an amount in naira, e.g. 500";
  }
  const min = nairaToKobo(f.minFee);
  const max = nairaToKobo(f.maxFee);
  if (!p.minFee && !p.maxFee && min != null && max != null && min > max) p.minFee = "The minimum can't be more than the maximum";
  const road = Number(f.roadFactor);
  if (!(road >= 1 && road <= 3)) p.roadFactor = "Between 1 and 3";
  const ttl = Number(f.quoteTtlMinutes);
  if (!whole(f.quoteTtlMinutes) || ttl < 1 || ttl > 120) p.quoteTtlMinutes = "Whole minutes, 1 to 120";
  const pct = Number(f.approvalIncreasePercent);
  if (!(f.approvalIncreasePercent.trim() !== "" && pct >= 0 && pct <= 100)) p.approvalIncreasePercent = "Between 0 and 100";
  return p;
}

/** The form as the API takes it. Call only when there are no problems. */
export function settingsToPatch(f: SettingsForm) {
  return {
    pricingMethod: f.pricingMethod,
    baseFeeKobo: nairaToKobo(f.baseFee) ?? 0,
    perKmKobo: nairaToKobo(f.perKm) ?? 0,
    minFeeKobo: nairaToKobo(f.minFee) ?? 0,
    maxFeeKobo: nairaToKobo(f.maxFee) ?? 0,
    roundingStepKobo: nairaToKobo(f.roundingStep) ?? 0,
    roadFactor: Number(f.roadFactor),
    quoteTtlMinutes: Number(f.quoteTtlMinutes),
    approvalIncreasePercent: Number(f.approvalIncreasePercent),
    approvalIncreaseKobo: nairaToKobo(f.approvalIncreaseFee) ?? 0,
    selfPickupEnabled: f.selfPickupEnabled,
    vendorDeliveryEnabled: f.vendorDeliveryEnabled,
    purchaseFlowEnabled: f.purchaseFlowEnabled,
  };
}

/** The fee a distance would cost with these numbers, to show the effect of a change before saving. */
export function previewFeeKobo(
  km: number,
  v: { baseFeeKobo: number; perKmKobo: number; minFeeKobo: number; maxFeeKobo: number; roundingStepKobo: number }
): number {
  const raw = v.baseFeeKobo + km * v.perKmKobo;
  const step = v.roundingStepKobo > 0 ? v.roundingStepKobo : 1;
  const rounded = Math.floor(raw / step + 0.5) * step;
  return Math.min(Math.max(rounded, v.minFeeKobo), v.maxFeeKobo);
}
