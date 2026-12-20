import { describe, it, expect } from "vitest";
import { buildVendorDeliveryOptions, pickDelivery } from "@/services/checkout";
import type { VendorDeliveryOffer } from "@/types/checkout";

const offer = (o: Partial<VendorDeliveryOffer> = {}): VendorDeliveryOffer => ({
  vendorId: "v1",
  deliveryAvailable: false,
  pickupAvailable: true,
  prepTimeMinutes: 30,
  deliveryFee: 0,
  pickupLocation: null, stations: [{id:"gate",name:"Gate",address:"Block B gate",active:true}],
  ...o,
});
const byMethod = (opts: ReturnType<typeof buildVendorDeliveryOptions>) =>
  Object.fromEntries(opts.map((o) => [o.method, o]));

describe("vendor delivery options", () => {
  it("defaults to the first active pickup point and submits the chosen station ID", () => {
    const stations = ["north", "south"].map(id => ({ id, name: id, address: "Gate", active: true }));
    const options = buildVendorDeliveryOptions("v1", offer({ stations }));
    expect(pickDelivery("v1", options)?.stationId).toBe("north");
    expect(pickDelivery("v1", options, "v1:station:south")?.stationId).toBe("south");
  });
  it("hides delivery when the vendor turned it off, with a reason", () => {
    const o = byMethod(buildVendorDeliveryOptions("v1", offer()));
    expect(o.campus_delivery.state).toBe("unavailable");
    expect(o.campus_delivery.message).toMatch(/doesn't offer delivery/);
    expect(o.vendor_pickup.state).toBe("available");
  });

  it("uses the vendor's own fee and prep time for delivery", () => {
    const o = byMethod(
      buildVendorDeliveryOptions("v1", offer({ deliveryAvailable: true, deliveryFee: 750, prepTimeMinutes: 45 }))
    );
    expect(o.campus_delivery).toMatchObject({ state: "available", fee: 750 });
    expect(o.campus_delivery.estimatedDelivery).toContain("45");
    expect(o.vendor_pickup.fee).toBe(0);
  });

  it("disables pickup when pickup is off", () => {
    const o = byMethod(buildVendorDeliveryOptions("v1", offer({ pickupAvailable: false, deliveryAvailable: true })));
    expect(o.vendor_pickup.state).toBe("unavailable");
  });

  it("tells the buyer where to collect for vendor pickup", () => {
    const at = byMethod(buildVendorDeliveryOptions("v1", offer()));
    expect(at.vendor_pickup.estimatedDelivery).toBe("Block B gate");
  });

  it("requires a station even with a legacy pickup address", () => {
    expect(pickDelivery("v1", buildVendorDeliveryOptions("v1",offer({stations:[],pickupLocation:"Gate"})))).toBeNull();
    expect(pickDelivery("v1", buildVendorDeliveryOptions("v1"))).toBeNull();
  });

  it("defaults to free pickup, then delivery, then nothing", () => {
    const pick = (x: Partial<VendorDeliveryOffer>) =>
      pickDelivery("v1", buildVendorDeliveryOptions("v1", offer(x)));
    expect(pick({ deliveryAvailable: true, deliveryFee: 500 })).toMatchObject({ method: "vendor_pickup", fee: 0 });
    expect(pick({ pickupAvailable: false, deliveryAvailable: true, deliveryFee: 500 })).toMatchObject({
      method: "campus_delivery",
      fee: 500,
    });
    expect(pick({ pickupAvailable: false })).toBeNull();
  });
});
