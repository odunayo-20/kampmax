/**
 * How an agent's listing is doing, and paying to have it shown first. Pure text and
 * numbers, so the web pages and the mobile screens say exactly the same things.
 * The mobile copy is `src/lib/agent-growth.ts` in kampmax-mobile: change one, change the other.
 */

export interface DayViews {
  day: string;
  views: number;
}

export interface RentVsArea {
  yours: number;
  areaMedian: number;
  sample: number;
  /** Positive: above similar places. */
  percentVsArea: number;
}

export interface PerformanceTip {
  id: string;
  text: string;
}

export interface ListingPerformance {
  listingId: string;
  title: string;
  views: { total: number; last7: number; before7: number; days: DayViews[] };
  saves: { total: number; last7: number };
  enquiries: { total: number; last14: number; waitingForReply: number };
  askRate: number | null;
  rent: RentVsArea | null;
  viewingTimesOffered: boolean;
  promoted: { running: boolean; endsAt: string | null };
  tips: PerformanceTip[];
}

export type BoostBlocker = "OFF" | "NOT_LIVE" | "ALREADY" | "FULL";

export interface BoostQuote {
  enabled: boolean;
  /** Naira for one period. */
  price: number;
  currency: "NGN";
  days: number;
  placesLeft: number;
  blocker: BoostBlocker | null;
  message: string | null;
  endsAt: string | null;
}

export interface BoostView {
  id: string;
  listingId: string;
  reference: string;
  status: "PENDING" | "ACTIVE" | "FAILED";
  amount: number;
  days: number;
  startsAt: string | null;
  endsAt: string | null;
  failureReason: string | null;
}

export interface BoostStart {
  boost: BoostView;
  /** Where to pay. Absent when the promotion is free and has already started. */
  authorizationUrl?: string;
}

/** Paystack references of a promotion start with this (the server routes the payment by it). */
export const BOOST_REFERENCE_PREFIX = "ACB-";
export const PROMOTED_LABEL = "Promoted";
export const PROMOTE_NOTE = "A promoted listing is shown first in search for the days you pay for, and is marked Promoted so students know. It does not renew by itself.";
export const PERFORMANCE_HINT = "Page opens are visits to the listing, not people.";

/** How this week compares with the one before it. */
export function trendText(last7: number, before7: number): string {
  if (last7 === 0 && before7 === 0) return "No page opens in the last two weeks.";
  const diff = last7 - before7;
  if (diff === 0) return "The same as the week before.";
  return diff > 0 ? `${diff} more than the week before.` : `${-diff} fewer than the week before.`;
}

export function opensLine(last7: number): string {
  return `${last7} ${last7 === 1 ? "page open" : "page opens"} in the last 7 days`;
}

/** Bar heights for a row of days: the busiest day is `max`, a quiet day still shows a sliver. */
export function barHeights(days: DayViews[], max: number): number[] {
  const top = Math.max(1, ...days.map((d) => d.views));
  return days.map((d) => (d.views === 0 ? 2 : Math.max(4, Math.round((d.views / top) * max))));
}

/** Enquiries as a share of page opens, said as "for every 100 opens". */
export function askRateText(rate: number | null): string {
  if (rate === null) return "No page opens yet.";
  return `${rate} ${rate === 1 ? "enquiry" : "enquiries"} for every 100 page opens`;
}

/** Where this rent sits among similar live listings near the same campus. Null when there are too few to say. */
export function rentCompareText(rent: RentVsArea | null, money: (n: number) => string): string | null {
  if (!rent) return null;
  const typical = `about ${money(rent.areaMedian)} a month`;
  if (Math.abs(rent.percentVsArea) < 5) return `Your rent is in line with similar places near this campus (${typical}).`;
  const how = rent.percentVsArea > 0 ? `${rent.percentVsArea}% above` : `${-rent.percentVsArea}% below`;
  return `Your rent is ${how} similar places near this campus (${typical}).`;
}

export function boostPriceText(quote: Pick<BoostQuote, "price" | "days">, money: (n: number) => string): string {
  const days = `${quote.days} ${quote.days === 1 ? "day" : "days"}`;
  return quote.price > 0 ? `${money(quote.price)} for ${days}` : `Free for ${days}`;
}

export function dateText(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export function promotedUntilText(endsAt: string): string {
  return `Promoted until ${dateText(endsAt)}`;
}

/** What to tell the agent about a promotion payment, by what the server says. */
export function boostOutcomeText(boost: Pick<BoostView, "status" | "endsAt" | "failureReason">): string {
  if (boost.status === "ACTIVE") return boost.endsAt ? `${promotedUntilText(boost.endsAt)}.` : "Your listing is promoted.";
  if (boost.status === "FAILED") return boost.failureReason ? `The payment did not go through: ${boost.failureReason}` : "The payment did not go through. You have not been charged.";
  return "We have not received the payment yet. If you have paid, check again in a moment.";
}
