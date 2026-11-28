import { describe, expect, it } from "vitest";
import { customerSummary, customersEmpty, SEGMENT_PILLS } from "../customers-meta";

describe("customers list (the mobile app's words)", () => {
  it("works out who came back and who has gone quiet", () => {
    expect(customerSummary({ all: 10, returning: 3, frequent: 1, inactive: 2 })).toEqual({ total: 10, comeBackPercent: 40, inactive: 2 });
    expect(customerSummary({ all: 0, returning: 0, frequent: 0, inactive: 0 }).comeBackPercent).toBeNull();
  });

  it("names the groups and the empty list plainly", () => {
    expect(SEGMENT_PILLS.map((p) => p.label)).toEqual(["All", "New", "Returning", "Frequent", "Gone quiet"]);
    expect(customersEmpty(true).title).toBe("No customers match");
    expect(customersEmpty(false).title).toBe("No customers yet");
  });
});
