import { describe, expect, it } from "vitest";
import {
  askRateText,
  barHeights,
  boostOutcomeText,
  boostPriceText,
  opensLine,
  promotedUntilText,
  rentCompareText,
  trendText,
} from "./agent-growth";

const money = (n: number) => `N${n}`;

describe("agent growth text", () => {
  it("compares this week with the week before", () => {
    expect(trendText(0, 0)).toBe("No page opens in the last two weeks.");
    expect(trendText(5, 5)).toBe("The same as the week before.");
    expect(trendText(9, 4)).toBe("5 more than the week before.");
    expect(trendText(1, 4)).toBe("3 fewer than the week before.");
    expect(opensLine(1)).toBe("1 page open in the last 7 days");
    expect(opensLine(12)).toBe("12 page opens in the last 7 days");
  });

  it("draws the busiest day full height and keeps a quiet day visible", () => {
    const days = [0, 5, 10].map((views, i) => ({ day: `2026-12-0${i + 1}`, views }));
    expect(barHeights(days, 50)).toEqual([2, 25, 50]);
    expect(barHeights([{ day: "d", views: 0 }], 50)).toEqual([2]);
  });

  it("says the enquiry rate per 100 page opens", () => {
    expect(askRateText(null)).toBe("No page opens yet.");
    expect(askRateText(1)).toBe("1 enquiry for every 100 page opens");
    expect(askRateText(3.3)).toBe("3.3 enquiries for every 100 page opens");
  });

  it("says where the rent sits, and nothing without a sample", () => {
    expect(rentCompareText(null, money)).toBeNull();
    const rent = (percentVsArea: number) => ({ yours: 1, areaMedian: 100000, sample: 5, percentVsArea });
    expect(rentCompareText(rent(2), money)).toMatch(/in line with similar places/);
    expect(rentCompareText(rent(30), money)).toMatch(/30% above similar places near this campus \(about N100000 a month\)/);
    expect(rentCompareText(rent(-20), money)).toMatch(/20% below/);
  });

  it("prices a promotion and reports what happened to the payment", () => {
    expect(boostPriceText({ price: 2000, days: 7 }, money)).toBe("N2000 for 7 days");
    expect(boostPriceText({ price: 0, days: 1 }, money)).toBe("Free for 1 day");
    expect(promotedUntilText("2026-12-22T10:00:00Z")).toBe("Promoted until 22 December 2026");
    expect(boostOutcomeText({ status: "ACTIVE", endsAt: "2026-12-22T10:00:00Z", failureReason: null })).toBe("Promoted until 22 December 2026.");
    expect(boostOutcomeText({ status: "PENDING", endsAt: null, failureReason: null })).toMatch(/not received the payment yet/);
    expect(boostOutcomeText({ status: "FAILED", endsAt: null, failureReason: "Declined" })).toMatch(/did not go through: Declined/);
    expect(boostOutcomeText({ status: "FAILED", endsAt: null, failureReason: null })).toMatch(/not been charged/);
  });
});
