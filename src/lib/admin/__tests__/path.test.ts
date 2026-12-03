import { describe, expect, it } from "vitest";
import { resolveAdminPath } from "../path";

describe("resolveAdminPath", () => {
  it("falls back to admin when nothing is set", () => {
    expect(resolveAdminPath(undefined)).toBe("admin");
    expect(resolveAdminPath("  ")).toBe("admin");
  });

  it("accepts a long segment and trims slashes", () => {
    expect(resolveAdminPath("/3f9a1c07b2d84e5a61/")).toBe("3f9a1c07b2d84e5a61");
  });

  it("rejects short, guessable, multi-segment or odd values", () => {
    for (const bad of ["ops", "admin", "ADMIN", "a/b/c/d/e/f/g/h", "has space here", "bad.dot.path"]) {
      expect(() => resolveAdminPath(bad)).toThrow();
    }
  });
});
