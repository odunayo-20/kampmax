import { describe, expect, it } from "vitest";
import { getNavForRole } from "../navigation";
import { canSeeSection } from "../permissions";

const labels = (role: "SUPER_ADMIN" | "ADMIN" | "CAMPUS_ADMIN") =>
  getNavForRole(role).flatMap((g) => g.items.map((i) => i.key));

describe("Team & Invitations access", () => {
  it("is open to a Super Admin only", () => {
    expect(canSeeSection("SUPER_ADMIN", "team")).toBe(true);
    expect(canSeeSection("ADMIN", "team")).toBe(false);
    expect(canSeeSection("CAMPUS_ADMIN", "team")).toBe(false);
  });

  it("shows in the menu for a Super Admin and not for an Admin", () => {
    expect(labels("SUPER_ADMIN")).toContain("team");
    expect(labels("ADMIN")).not.toContain("team");
  });
});

describe("Campus Admin console access", () => {
  it("opens only the user directory and the campus feed", () => {
    expect(labels("CAMPUS_ADMIN")).toEqual(["users", "campusFeed"]);
    expect(canSeeSection("CAMPUS_ADMIN", "users")).toBe(true);
    expect(canSeeSection("CAMPUS_ADMIN", "campusFeed")).toBe(true);
    for (const key of ["dashboard", "orders", "wallet", "payouts", "finance", "settings", "permissions"] as const) {
      expect(canSeeSection("CAMPUS_ADMIN", key)).toBe(false);
    }
  });
});
