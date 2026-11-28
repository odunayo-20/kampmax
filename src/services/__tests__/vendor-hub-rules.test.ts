import { describe, expect, it } from "vitest";
import { buildStoreHealth, nextSetupStep, ordersToHandle } from "../vendor-dashboard-api";
import { latestPaymentLine } from "@/lib/hub-common";

describe("seller hub rules (the mobile seller hub's)", () => {
  it("counts every order the seller still has to move", () => {
    expect(ordersToHandle([{ status: "PENDING", count: 2 }, { status: "CONFIRMED", count: 1 }, { status: "PROCESSING", count: 3 }, { status: "DELIVERED", count: 9 }] as never)).toBe(6);
  });

  it("offers one setup step with a link, and none once the store is set up", () => {
    const health = buildStoreHealth({ logo: "l", banner: "b", description: "", phone: "1", businessAddress: "a", verificationStatus: "VERIFIED" } as never, 1);
    expect(nextSetupStep(health)).toEqual({ title: "Store description", detail: "Tell shoppers what you sell.", href: "/vendor/store", progress: "4 of 5 done" });
    expect(nextSetupStep(buildStoreHealth({ logo: "l", banner: "b", description: "Snacks", phone: "1", businessAddress: "a", verificationStatus: "VERIFIED" } as never, 1))).toBeNull();
  });

  it("reads a seller ledger entry as the latest payment", () => {
    expect(latestPaymentLine([{ status: "successful", direction: "credit", amount: 4500, description: "Order KMX-1" }], (n) => `₦${n}`)).toBe("Received ₦4500 · Order KMX-1");
  });
});
