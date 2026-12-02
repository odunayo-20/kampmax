import { describe, expect, it } from "vitest";
import {
  actionLabel,
  actionRateCaption,
  CONTENT_TYPES,
  biggestDropText,
  dayLabel,
  formatRate,
  freshnessView,
  outcomeLabel,
  outcomeNeedsAttention,
  percentChange,
  retentionShade,
  shortId,
  sourceLabel,
} from "../behavior";
import { getNavForRole } from "../navigation";
import { canAdminPerform, canSeeSection } from "../permissions";

const NOW = Date.parse("2026-12-02T12:00:00Z");
const minsBefore = (m: number) => new Date(NOW - m * 60_000).toISOString();

describe("freshnessView", () => {
  it("says live with how long ago the last event was", () => {
    const v = freshnessView({ status: "ok", lastEventAt: minsBefore(3), lastRollupAt: null }, NOW);
    expect(v).toEqual({ tone: "success", label: "Live, last event 3 min ago" });
  });

  it("says just now under a minute, and hours past an hour", () => {
    expect(freshnessView({ status: "ok", lastEventAt: minsBefore(0), lastRollupAt: null }, NOW).label).toBe("Live, last event just now");
    expect(freshnessView({ status: "ok", lastEventAt: minsBefore(150), lastRollupAt: null }, NOW).label).toBe("Live, last event 2 hours ago");
  });

  it("warns when no events arrived for a day", () => {
    const v = freshnessView({ status: "stale", lastEventAt: minsBefore(60 * 30), lastRollupAt: null }, NOW);
    expect(v.tone).toBe("warning");
    expect(v.label).toBe("No events for 30 hours");
    expect(v.detail).toMatch(/apps are still sending/);
  });

  it("explains an empty feed without alarm", () => {
    const v = freshnessView({ status: "no_data", lastEventAt: null, lastRollupAt: null }, NOW);
    expect(v.tone).toBe("neutral");
    expect(v.label).toBe("No data yet");
    expect(v.detail).toMatch(/once the apps start sending/);
  });
});

describe("numbers", () => {
  it("formats rates and shows a dash when not measurable", () => {
    expect(formatRate(50)).toBe("50%");
    expect(formatRate(22.2)).toBe("22.2%");
    expect(formatRate(0)).toBe("0%");
    expect(formatRate(null)).toBe("-");
    expect(formatRate(undefined)).toBe("-");
  });

  it("computes the change against the period before", () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(0, 0)).toBe(0);
    expect(percentChange(10, 0)).toBeUndefined();
  });

  it("shades retention cells only when there is something to show", () => {
    expect(retentionShade(null)).toBeUndefined();
    expect(retentionShade(0)).toBeUndefined();
    expect(retentionShade(10)).toMatch(/^rgba\(/);
    expect(retentionShade(100)).toBe("rgba(23,105,255,0.55)");
  });

  it("labels calendar days without time zone shifts", () => {
    expect(dayLabel("2026-12-02")).toBe("2 Dec");
    expect(dayLabel("2026-01-31")).toBe("31 Jan");
  });
});

describe("wording", () => {
  it("labels ingest outcomes in plain language", () => {
    expect(outcomeLabel("rejected_unknown_event")).toBe("Unknown event name (old or wrong app version)");
    expect(outcomeLabel("duplicate")).toBe("Repeated (safe retries)");
    expect(outcomeLabel("internal")).toBe("Staff activity (excluded from charts)");
    expect(outcomeLabel("rejected_ts_range")).toBe("Wrong phone clock or too old");
    expect(outcomeLabel("failed")).toBe("Could not be stored");
    expect(outcomeLabel("something_new")).toBe("something new");
  });

  it("flags only the outcomes that need a look", () => {
    expect(outcomeNeedsAttention("failed")).toBe(true);
    expect(outcomeNeedsAttention("rejected_unknown_event")).toBe(true);
    expect(outcomeNeedsAttention("accepted")).toBe(false);
    expect(outcomeNeedsAttention("duplicate")).toBe(false);
    expect(outcomeNeedsAttention("internal")).toBe(false);
  });

  it("explains the action rate", () => {
    expect(actionLabel("add_to_cart")).toBe("Added to cart");
    expect(actionRateCaption("add_to_cart")).toBe('Action rate = "added to cart" events divided by views.');
    expect(actionRateCaption(null)).toMatch(/no action rate/);
  });

  it("names sources and shortens ids", () => {
    expect(sourceLabel("share")).toBe("Shared link");
    expect(sourceLabel("search")).toBe("Search engine");
    expect(sourceLabel("social")).toBe("Social media");
    expect(sourceLabel("website")).toBe("Another website");
    expect(sourceLabel("mystery")).toBe("mystery");
    expect(shortId("0f3c9a52-7a5d-4d0e-8a1d-0a1b2c3d4e5f")).toBe("0f3c9a52…");
    expect(shortId("prod-p1")).toBe("prod-p1");
  });

  it("names the step people leave at", () => {
    const steps = [{ label: "Viewed a product" }, { label: "Added to cart" }, { label: "Paid" }];
    expect(biggestDropText(steps, 1)).toBe('Most people leave between "Viewed a product" and "Added to cart".');
    expect(biggestDropText(steps, null)).toBeNull();
    expect(biggestDropText(steps, 0)).toBeNull();
    expect(biggestDropText(steps, 9)).toBeNull();
  });
});

describe("content types", () => {
  it("lists campuses next to the other kinds", () => {
    expect(CONTENT_TYPES.find((t) => t.key === "campus")?.label).toBe("Campuses");
  });
});

describe("access", () => {
  it("shows Behaviour to Super Admins and Admins only", () => {
    for (const role of ["SUPER_ADMIN", "ADMIN"] as const) {
      expect(canSeeSection(role, "behavior")).toBe(true);
      expect(getNavForRole(role).flatMap((g) => g.items.map((i) => i.href))).toContain("/admin/behavior");
    }
    expect(canSeeSection("CAMPUS_ADMIN", "behavior")).toBe(false);
    expect(getNavForRole("CAMPUS_ADMIN").flatMap((g) => g.items.map((i) => i.href))).not.toContain("/admin/behavior");
  });

  it("follows the live permission slug when the session has one", () => {
    expect(canAdminPerform({ role: "ADMIN", permissions: ["analytics.behavior.read"] }, "behavior", "read")).toBe(true);
    expect(canAdminPerform({ role: "ADMIN", permissions: ["users.read"] }, "behavior", "read")).toBe(false);
  });
});
