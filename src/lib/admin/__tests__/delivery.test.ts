import { describe, expect, it } from "vitest";
import { ADMIN_NAV_GROUPS } from "../navigation";
import { canAdminPerform, canSeeSection } from "../permissions";
import { koboToNaira, moveLabel, nairaToKobo, previewFeeKobo, settingsProblems, settingsToForm, settingsToPatch } from "../delivery";
import type { DeliverySettings } from "@/types/delivery";

const settings: DeliverySettings = {
  pricingMethod: "distance",
  baseFeeKobo: 20000,
  perKmKobo: 15000,
  minFeeKobo: 30000,
  maxFeeKobo: 200000,
  roundingStepKobo: 1000,
  roadFactor: 1.35,
  quoteTtlMinutes: 30,
  approvalIncreasePercent: 10,
  approvalIncreaseKobo: 10000,
  selfPickupEnabled: true,
  vendorDeliveryEnabled: true,
  kampmaxDeliveryEnabled: false,
  purchaseFlowEnabled: false,
  updatedAt: "2026-12-14T00:00:00Z",
};

describe("delivery money", () => {
  it("shows kobo as naira and reads typed naira back as whole kobo", () => {
    expect(koboToNaira(150000)).toBe("₦1,500");
    expect(koboToNaira(150050)).toBe("₦1,500.50");
    expect(nairaToKobo("₦1,500")).toBe(150000);
    expect(nairaToKobo("12.5")).toBe(1250);
    expect(nairaToKobo("")).toBeNull();
    expect(nairaToKobo("12.555")).toBeUndefined();
    expect(nairaToKobo("-5")).toBeUndefined();
    expect(nairaToKobo("abc")).toBeUndefined();
  });

  it("prices a distance the way the backend does: round half up, then the lowest and highest fee", () => {
    const v = { baseFeeKobo: 20000, perKmKobo: 15000, minFeeKobo: 30000, maxFeeKobo: 200000, roundingStepKobo: 1000 };
    expect(previewFeeKobo(0, v)).toBe(30000);
    expect(previewFeeKobo(2.5, v)).toBe(58000);
    expect(previewFeeKobo(100, v)).toBe(200000);
    expect(previewFeeKobo(0.0333, { ...v, baseFeeKobo: 0, perKmKobo: 100000, minFeeKobo: 0 })).toBe(3000);
  });
});

describe("the settings form", () => {
  it("round-trips the numbers", () => {
    const form = settingsToForm(settings);
    expect(settingsProblems(form)).toEqual({});
    expect(settingsToPatch(form)).toMatchObject({ baseFeeKobo: 20000, perKmKobo: 15000, roadFactor: 1.35, quoteTtlMinutes: 30, purchaseFlowEnabled: false });
  });

  it("names each field that cannot be saved", () => {
    const form = { ...settingsToForm(settings), baseFee: "abc", minFee: "5000", maxFee: "100", roadFactor: "0.5", quoteTtlMinutes: "1.5", approvalIncreasePercent: "" };
    expect(Object.keys(settingsProblems(form)).sort()).toEqual(["approvalIncreasePercent", "baseFee", "minFee", "quoteTtlMinutes", "roadFactor"]);
  });

  it("never sends the rider switch", () => {
    expect(settingsToPatch(settingsToForm(settings))).not.toHaveProperty("kampmaxDeliveryEnabled");
  });
});

describe("moves and the menu", () => {
  it("words a retry and a cancel for the admin", () => {
    expect(moveLabel("FAILED", "READY")).toBe("Send back to ready");
    expect(moveLabel("READY", "CANCELLED")).toBe("Cancel delivery");
  });

  it("puts both delivery screens under Commerce for the two full roles only", () => {
    const hrefs = ADMIN_NAV_GROUPS.find((g) => g.id === "commerce")?.items.map((i) => i.href) ?? [];
    expect(hrefs).toEqual(expect.arrayContaining(["/admin/deliveries", "/admin/delivery"]));
    expect(canSeeSection("ADMIN", "deliveries")).toBe(true);
    expect(canSeeSection("CAMPUS_ADMIN", "deliveries")).toBe(false);
    expect(canSeeSection("CAMPUS_ADMIN", "deliveryPricing")).toBe(false);
  });

  it("follows the backend's permission slugs when the session carries them", () => {
    const base = { role: "ADMIN" as const };
    expect(canAdminPerform({ ...base, permissions: ["delivery.manage"] }, "delivery", "manage")).toBe(true);
    expect(canAdminPerform({ ...base, permissions: ["delivery.read"] }, "delivery", "manage")).toBe(false);
    expect(canAdminPerform({ ...base, permissions: ["orders.manage"] }, "delivery", "moveOrders")).toBe(true);
  });
});
