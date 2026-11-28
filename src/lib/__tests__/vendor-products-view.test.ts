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
