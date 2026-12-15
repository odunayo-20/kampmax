import { describe, expect, it } from "vitest";
import { currentProfileFor, heldSubtitle, splitForSwitcher } from "./profile-switcher";
import { PROFILE_DEFINITIONS, type ProfileId, type ProfileState } from "@/hooks/use-my-profiles";

const states = (over: Partial<Record<ProfileId, ProfileState>>): Record<ProfileId, ProfileState> => ({
  vendor: { status: "none" },
  freelancer: { status: "none" },
  service: { status: "none" },
  employer: { status: "none" },
  agent: { status: "none" },
  ...over,
});

describe("profile switcher", () => {
  it("knows which dashboard you are in from the address, and null on the customer side", () => {
    expect(currentProfileFor("/freelancer/dashboard/gigs")?.id).toBe("freelancer");
    expect(currentProfileFor("/service-provider")?.id).toBe("service");
    expect(currentProfileFor("/vendor/products")?.id).toBe("vendor");
    expect(currentProfileFor("/home")).toBeNull();
    expect(currentProfileFor("/vendors-near-me")).toBeNull();
  });

  it("splits the others into held, couldn't check, and could start, without the current one", () => {
    const split = splitForSwitcher(
      states({ vendor: { status: "active", sub: "Alade's Store" }, freelancer: { status: "active" }, agent: { status: "error" } }),
      "freelancer"
    );
    expect(split.held.map((r) => r.definition.id)).toEqual(["vendor"]);
    expect(split.unchecked.map((r) => r.definition.id)).toEqual(["agent"]);
    expect(split.available.map((r) => r.definition.id)).toEqual(["service", "employer"]);
  });

  it("shows nothing until the checks have answered", () => {
    expect(splitForSwitcher(undefined, null)).toEqual({ held: [], unchecked: [], available: [] });
  });

  it("names a held profile by its store or business, else by what it is for", () => {
    const vendor = PROFILE_DEFINITIONS.find((p) => p.id === "vendor")!;
    expect(heldSubtitle(vendor, { status: "active", sub: "Alade's Store" })).toBe("Alade's Store");
    expect(heldSubtitle(vendor, { status: "active" })).toBe(vendor.description);
  });
});
