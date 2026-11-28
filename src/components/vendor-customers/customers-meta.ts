import type { BadgeVariant } from "@/components/admin/StatusBadge";
import type { VendorCustomerSegment } from "@/types/vendor-customers";
import { VENDOR_CUSTOMER_SORT } from "@/types/vendor-customers";
import type { VendorCustomerSortField } from "@/types/vendor-customers";

export const SEGMENT_LABELS: Record<VendorCustomerSegment, string> = {
  new: "New",
  returning: "Returning",
  frequent: "Frequent",
  inactive: "Gone quiet",
};

export function customerSegmentLabel(segment: VendorCustomerSegment): string {
  return SEGMENT_LABELS[segment] ?? segment;
}

export function customerSegmentVariant(segment: VendorCustomerSegment): BadgeVariant {
  switch (segment) {
    case "new":
      return "info";
    case "returning":
      return "blue";
    case "frequent":
      return "success";
    case "inactive":
      return "neutral";
  }
}

export const CUSTOMER_SORT_OPTIONS: { value: VendorCustomerSortField; label: string }[] = [
  { value: VENDOR_CUSTOMER_SORT.RECENT, label: "Recently active" },
  { value: VENDOR_CUSTOMER_SORT.OLDEST, label: "Oldest" },
  { value: VENDOR_CUSTOMER_SORT.NAME, label: "Name" },
  { value: VENDOR_CUSTOMER_SORT.HIGHEST_SPEND, label: "Highest spend" },
  { value: VENDOR_CUSTOMER_SORT.MOST_ORDERS, label: "Most orders" },
];

/** The group chips, in the mobile app's words; the names come from SEGMENT_LABELS. */
export const SEGMENT_PILLS: { value: VendorCustomerSegment | "all"; label: string }[] = [
  { value: "all", label: "All" },
  ...(Object.keys(SEGMENT_LABELS) as VendorCustomerSegment[]).map((value) => ({ value, label: SEGMENT_LABELS[value] })),
];

/** Customers, the share who came back (returning or frequent), and how many have gone quiet. The mobile app's summary. */
export function customerSummary(counts: { all: number; returning: number; frequent: number; inactive: number }) {
  const total = counts.all ?? 0;
  const back = (counts.returning ?? 0) + (counts.frequent ?? 0);
  return { total, comeBackPercent: total > 0 ? Math.round((back / total) * 100) : null, inactive: counts.inactive ?? 0 };
}

/** The empty list, saying what is going on. */
export function customersEmpty(filtered: boolean): { title: string; text: string } {
  return filtered
    ? { title: "No customers match", text: "Try a different search or group." }
    : { title: "No customers yet", text: "People who buy from your store show up here, with what they bought and how often they come back." }
}
