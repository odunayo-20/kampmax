// Pure helpers for the admin Behaviour console (formatting and wording only).

import type {
  BehaviorContentSort,
  BehaviorContentType,
  BehaviorFreshness,
  BehaviorPlatform,
  BehaviorRangePreset,
} from "@/types/behavior";

export const RANGE_OPTIONS: { key: BehaviorRangePreset; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "last7d", label: "7 days" },
  { key: "last30d", label: "30 days" },
  { key: "last90d", label: "90 days" },
  { key: "custom", label: "Custom" },
];

export const PLATFORM_OPTIONS: { key: BehaviorPlatform; label: string }[] = [
  { key: "all", label: "All" },
  { key: "ios", label: "iOS" },
  { key: "android", label: "Android" },
  { key: "web", label: "Web" },
];

export const CONTENT_TYPES: { key: BehaviorContentType; label: string }[] = [
  { key: "product", label: "Products" },
  { key: "job", label: "Jobs" },
  { key: "gig", label: "Gigs" },
  { key: "service", label: "Services" },
  { key: "event", label: "Events" },
  { key: "accommodation", label: "Accommodation" },
  { key: "blog", label: "Blog posts" },
  { key: "store", label: "Stores" },
  { key: "campus", label: "Campuses" },
];

export const CONTENT_SORTS: { key: BehaviorContentSort; label: string }[] = [
  { key: "views", label: "Most viewed" },
  { key: "rate", label: "Lowest action rate" },
  { key: "quiet", label: "Viewed but no action" },
];

/** What "acting on" an item means, per backend primary action. */
const ACTION_LABELS: Record<string, string> = {
  add_to_cart: "Added to cart",
  save_item: "Saved",
  share: "Shared",
  send_message: "Messaged",
  apply_job: "Applied",
  enquiry_sent: "Enquired",
  hire_start: "Started hiring",
  book_start: "Started booking",
  ticket_start: "Started ticket checkout",
  search_result_click: "Opened from search",
};

export function actionLabel(name: string): string {
  return ACTION_LABELS[name] ?? name.replaceAll("_", " ");
}

/** "Action rate = added to cart / views" */
export function actionRateCaption(primaryAction: string | null): string {
  if (!primaryAction) return "No single action defines success for this kind of item, so no action rate is shown.";
  return `Action rate = "${actionLabel(primaryAction).toLowerCase()}" events divided by views.`;
}

const OUTCOME_LABELS: Record<string, string> = {
  accepted: "Stored",
  duplicate: "Repeated (safe retries)",
  internal: "Staff activity (excluded from charts)",
  failed: "Could not be stored",
  rejected_unknown_event: "Unknown event name (old or wrong app version)",
  rejected_missing_field: "Missing a required detail",
  rejected_invalid: "Malformed event",
  rejected_ts_range: "Wrong phone clock or too old",
  rejected_bot: "Crawler or bot traffic",
  rejected_batch: "Unusable request",
};

export function outcomeLabel(outcome: string): string {
  return OUTCOME_LABELS[outcome] ?? outcome.replaceAll("_", " ");
}

/** Outcomes the admin should look at (everything that lost data or means a bad app build). */
export function outcomeNeedsAttention(outcome: string): boolean {
  return outcome === "failed" || outcome === "rejected_unknown_event" || outcome === "rejected_ts_range" || outcome === "rejected_invalid" || outcome === "rejected_missing_field";
}

const SOURCE_LABELS: Record<string, string> = {
  direct: "Opened the app directly",
  share: "Shared link",
  push: "Notification",
  referral: "Referral code",
  deeplink: "Link from elsewhere",
  search: "Search engine",
  social: "Social media",
  website: "Another website",
  web: "Website",
  other: "Other",
};

export function sourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? source;
}

export function platformLabel(platform: string): string {
  return PLATFORM_OPTIONS.find((p) => p.key === platform)?.label ?? platform;
}

export function formatCount(n: number): string {
  return n.toLocaleString("en-NG");
}

/** "12.5%" for a measured rate; "-" when it cannot be measured yet. */
export function formatRate(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || Number.isNaN(rate)) return "-";
  return `${Number.isInteger(rate) ? rate : rate.toFixed(1)}%`;
}

/** Change against the previous period, as a signed percentage. 0 -> 0 is no change; from 0 up is undefined. */
export function percentChange(current: number, previous: number): number | undefined {
  if (previous <= 0) return current > 0 ? undefined : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function minutesAgo(iso: string | null, now = Date.now()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((now - t) / 60_000));
}

function span(minutes: number): string {
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  return `${Math.floor(hours / 24)} days ago`;
}

export interface FreshnessView {
  tone: "success" | "warning" | "neutral";
  label: string;
  /** Longer explanation, shown under the pill when there is something to do. */
  detail?: string;
}

export function freshnessView(f: BehaviorFreshness, now = Date.now()): FreshnessView {
  if (f.status === "no_data") {
    return {
      tone: "neutral",
      label: "No data yet",
      detail: "Numbers appear here once the apps start sending events. Nothing has arrived in the last 8 days.",
    };
  }
  const mins = minutesAgo(f.lastEventAt, now);
  if (f.status === "stale") {
    const hours = mins === null ? null : Math.floor(mins / 60);
    return {
      tone: "warning",
      label: hours === null ? "No recent events" : `No events for ${hours} hours`,
      detail: "Check the apps are still sending events (an old build, or a broken release, can stop them).",
    };
  }
  return { tone: "success", label: mins === null ? "Live" : `Live, last event ${span(mins)}` };
}

/** Heat shade for a retention cell: 0 -> transparent, 100 -> strongest. Returns an rgba string. */
export function retentionShade(rate: number | null): string | undefined {
  if (rate === null || rate <= 0) return undefined;
  const alpha = Math.min(0.55, 0.08 + (rate / 100) * 0.6);
  return `rgba(23,105,255,${alpha.toFixed(2)})`;
}

/** Screen routes are templates like "/product/[id]"; show them as written, with "home" for the root. */
export function screenLabel(screen: string): string {
  return screen === "" || screen === "/" ? "home" : screen;
}

/** A readable id when an item's name is not known (deleted, or a type with no name lookup). */
export function shortId(id: string): string {
  return id.length > 12 ? `${id.slice(0, 8)}…` : id;
}

/** Text for the "most people leave here" line on a funnel. */
export function biggestDropText(steps: { label: string }[], dropStep: number | null): string | null {
  if (dropStep === null || dropStep < 1 || !steps[dropStep]) return null;
  return `Most people leave between "${steps[dropStep - 1].label}" and "${steps[dropStep].label}".`;
}

/** "2 Dec" for a YYYY-MM-DD day (the day is a calendar date, so no time zone shifts it). */
export function dayLabel(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return day;
  return d.toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: "UTC" });
}
