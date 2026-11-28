import { describe, expect, it } from "vitest";
import { canRequestPayout, payoutAmountProblem } from "../vendor-payouts";

const limits = { minPayout: 2000, maxPayout: 500000 };

describe("payouts (the mobile app's rule)", () => {
  it("says why a payout can't start", () => {
    expect(canRequestPayout({ status: "missing" }, 9000, limits).reason).toMatch(/Add a bank account/);
    expect(canRequestPayout({ status: "restricted" }, 9000, limits).reason).toMatch(/restricted/);
    expect(canRequestPayout({ status: "verified" }, 1500, limits).reason).toBe("You can withdraw once you have ₦2,000 available.");
    expect(canRequestPayout({ status: "verified" }, 9000, limits).ok).toBe(true);
  });

  it("checks the amount against the server's limits and the balance", () => {
    expect(payoutAmountProblem(1000, 9000, limits)).toBe("The smallest payout is ₦2,000.");
    expect(payoutAmountProblem(10000, 9000, limits)).toBe("You have ₦9,000 available.");
    expect(payoutAmountProblem(5000, 9000, limits)).toBeNull();
  });
});
