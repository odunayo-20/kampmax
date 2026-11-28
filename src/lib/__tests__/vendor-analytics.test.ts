import { describe, expect, it } from "vitest";
import { averageOrder, campusesFrom, earningsFrom, fulfillmentRate, productsFrom, salesInsight, stockCheck } from "../vendor-analytics";

describe("seller analytics (the mobile app's rules)", () => {
  it("has no rate or average when there is nothing to count", () => {
    expect(fulfillmentRate(0, 0)).toBeNull();
    expect(fulfillmentRate(10, 8)).toBe(80);
    expect(averageOrder(0, 3)).toBeNull();
    expect(averageOrder(9000, 3)).toBe(3000);
  });

  it("reads the real response fields", () => {
    expect(earningsFrom({ deliveredOrderValue: 1200 })).toBe(1200);
    expect(campusesFrom([{ campusId: "c1", campusName: "FUTA", count: "4" }, { campusName: null, count: 1 }, { count: 0 }])).toEqual([
      { campusId: "c1", campusName: "FUTA", count: 4 },
      { campusId: null, campusName: "No campus given", count: 1 },
    ]);
    expect(productsFrom({ total: 2, products: [{ id: "p", name: "Chin chin", price: 500, stockQuantity: 2, status: "ACTIVE" }] }).products[0].name).toBe("Chin chin");
  });

  it("reads the chart in a line and puts the lowest stock first", () => {
    expect(salesInsight([{ date: "2026-11-12", sales: 45000 }, { date: "2026-11-13", sales: 0 }, { date: "2026-11-14", sales: 2000 }])).toBe("Best day: 12 Nov, ₦45k. You sold on 2 days.");
    expect(salesInsight([])).toBeNull();
    const p = (id: string, stockQuantity: number) => ({ id, name: id, price: 1, stockQuantity, status: "ACTIVE" });
    expect(stockCheck([p("a", -1), p("b", 3), p("c", 0)]).map((x) => x.id)).toEqual(["c", "b", "a"]);
  });
});
