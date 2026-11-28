import { describe, expect, it } from "vitest";
import { buyAgainReason, buyAgainSummary } from "../buy-again";

describe("buy again (the mobile app's words)", () => {
  it("names what couldn't be added", () => {
    expect(buyAgainSummary({ added: 2, failed: [] }).title).toBe("Added to your cart");
    expect(buyAgainSummary({ added: 1, failed: [{ title: "Chin chin", reason: "no longer sold" }] })).toEqual({ title: "1 of 2 items added", text: "Not added:\nChin chin: no longer sold", goToCart: true });
    expect(buyAgainSummary({ added: 0, failed: [{ title: "Bag", reason: "Out of stock" }] }).goToCart).toBe(false);
    expect(buyAgainReason({ status: 404 })).toBe("no longer sold");
  });
});
