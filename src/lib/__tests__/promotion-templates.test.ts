import { describe, expect, it } from "vitest";
import { PROMOTION_TEMPLATES, templateInput } from "../promotion-templates";

describe("ready-made promotions (the mobile app's)", () => {
  it("offers the same five ideas", () => {
    expect(PROMOTION_TEMPLATES.map((t) => t.label)).toEqual(["Weekend sale", "Bigger baskets", "Welcome offer", "We miss you", "Flash sale"]);
  });

  it("fills the form from a template, with dates counted from now", () => {
    const input = templateInput("winback", new Date(2026, 10, 28, 9, 0));
    expect(input).toMatchObject({ title: "We miss you", eligibility: "returning_customers", discountValue: 10, startsAt: "2026-11-28T09:00", endsAt: "2026-12-05T09:00" });
    expect(templateInput("nope")).toBeNull();
  });
});
