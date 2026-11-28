import { describe, expect, it } from "vitest";
import { creditToUse, orderCity } from "../referral-credit";

describe("Kampmax credit at checkout (the mobile app's sum)", () => {
  it("uses the balance up to the programme's share of the order", () => {
    expect(creditToUse(5000, 10000, 20)).toBe(2000);
    expect(creditToUse(500, 10000, 20)).toBe(500);
    expect(creditToUse(500, 10000, 0)).toBe(0);
  });
  it("sends the campus as the order's town", () => {
    expect(orderCity("FUTA")).toBe("FUTA");
    expect(orderCity("")).toBe("Campus Area");
  });
});
