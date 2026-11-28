import { describe, expect, it } from "vitest";
import { filterFromParams, quickRestockOffer, stockText, visibleFilters } from "../vendor-products-view";

describe("seller product list rules (the mobile app's)", () => {
  it("reads stock plainly, with -1 as no limit", () => {
    expect(stockText(-1).text).toBe("No limit");
    expect(stockText(0).text).toBe("Sold out");
    expect(stockText(3).text).toBe("Only 3 left");
    expect(stockText(1200).text).toBe("1,200 in stock");
  });

  it("offers a top-up only for low or sold-out products that can still sell", () => {
    expect(quickRestockOffer({ publishedStatus: "active", stock: 2 })).toEqual([5, 10]);
    expect(quickRestockOffer({ publishedStatus: "archived", stock: 0 })).toBeNull();
    expect(quickRestockOffer({ publishedStatus: "active", stock: -1 })).toBeNull();
  });

  it("shows only the states that have products, and reads a link's filter", () => {
    expect(visibleFilters({ all: 4, active: 3, draft: 1 }, "all").map((f) => f.label)).toEqual(["All", "Live", "Draft"]);
    expect(visibleFilters({ all: 4, active: 4 }, "archived").map((f) => f.id)).toEqual(["all", "active", "archived"]);
    expect(filterFromParams(new URLSearchParams("status=sold_out"))).toBe("sold_out");
    expect(filterFromParams(new URLSearchParams("status=live"))).toBe("active");
    expect(filterFromParams(new URLSearchParams("status=inactive"))).toBeNull();
  });
});

import { marginOf, productActions, productStatusHint, salesNote } from "../vendor-products-view";

describe("one product's page (the mobile app's words)", () => {
  it("says what each state means and what can be done", () => {
    expect(productStatusHint("rejected", false)).toBe("Hidden from buyers by Kampmax.");
    expect(productStatusHint("active", true)).toMatch(/^Sold out/);
    expect(productActions("active")[0]).toBe("hide");
    expect(productActions("inactive")[0]).toBe("publish");
    expect(productActions("archived")).toEqual(["restore", "delete"]);
  });

  it("explains sales honestly and works out the margin", () => {
    const none = { unitsSold: 0, orders: 0, revenue: 0, last30Days: { units: 0, revenue: 0 }, inProgressUnits: 0, savedBy: 2, lastSoldAt: null };
    expect(salesNote(none, () => "")).toBe("2 people have saved this. A small discount can turn saves into sales.");
    expect(marginOf(5000, 3000)).toEqual({ amount: 2000, percent: 40 });
    expect(marginOf(5000, null)).toBeNull();
  });
});
