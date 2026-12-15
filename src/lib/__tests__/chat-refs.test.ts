import { describe, it, expect } from "vitest";
import { chatContext, mapsUrl, proposalProblem, refLabel, roundCoord, splitRef, timeStatus, withRef } from "../chat-refs";

const ID = "4e65979b-5e0e-444c-b477-249269bfc8b6";

describe("chat references", () => {
  it("adds a product, order or place line after the words and reads it back", () => {
    expect(withRef("This one?", { kind: "product", id: ID })).toBe(`This one?\n\nProduct: /marketplace/${ID}`);
    expect(splitRef(`This one?\n\nProduct: /marketplace/${ID}`)).toEqual({ body: "This one?", ref: { kind: "product", id: ID } });
    expect(splitRef(`Order: /orders/${ID}`)).toEqual({ body: "", ref: { kind: "order", id: ID } });
    expect(splitRef("Meet here\n\nPlace: 6.5244,3.3792").ref).toEqual({ kind: "place", lat: 6.5244, lng: 3.3792 });
  });

  it("rounds a place to about 11 metres before it is sent", () => {
    expect(roundCoord(6.524412345)).toBe(6.5244);
    expect(withRef("", { kind: "place", lat: 6.524412345, lng: 3.379198 })).toBe("Place: 6.5244,3.3792");
  });

  it("treats anything that is not a clean id or a real place as plain text", () => {
    expect(splitRef("Product: /marketplace/not-an-id").ref).toBeNull();
    expect(splitRef(`Order: /orders/${ID}x`).ref).toBeNull();
    expect(splitRef("Place: 95.0,3.0").ref).toBeNull();
    expect(() => withRef("", { kind: "product", id: "nope" })).toThrow();
    expect(() => withRef("", { kind: "place", lat: 120, lng: 0 })).toThrow();
  });

  it("counts only the first reference in a message", () => {
    expect(splitRef(`Product: /marketplace/${ID}\nOrder: /orders/${ID}`).ref?.kind).toBe("product");
  });

  it("says the chat is about the newest product, order or service, never a place", () => {
    const newestFirst = [{ text: "Place: 6.5,3.3" }, { text: `Order: /orders/${ID}` }, { text: `Product: /marketplace/${ID}` }];
    expect(chatContext(newestFirst)).toEqual({ kind: "order", id: ID });
    expect(chatContext([{ text: "hi" }, { text: `Product: /marketplace/${ID}`, deleted: true }])).toBeNull();
  });

  it("reads labels and map links plainly", () => {
    expect(refLabel({ kind: "place", lat: 1, lng: 2 })).toBe("Shared a location");
    expect(mapsUrl(6.52441, 3.37921)).toBe("https://www.google.com/maps/search/?api=1&query=6.5244,3.3792");
  });

  it("writes a proposed time and its answer as one line and reads them back", () => {
    expect(withRef("Gate B?", { kind: "time", at: "2026-12-18T14:00:00.000Z" })).toBe("Gate B?\n\nTime: 2026-12-18T14:00:00Z");
    expect(splitRef("Time: 2026-12-18T14:00:00Z").ref).toEqual({ kind: "time", at: "2026-12-18T14:00:00Z" });
    expect(splitRef("Time reply: declined 2026-12-18T14:00:00Z").ref).toEqual({ kind: "time-reply", answer: "declined", at: "2026-12-18T14:00:00Z" });
    expect(splitRef("Time: tomorrow").ref).toBeNull();
    expect(splitRef("Time: 2026-13-45T99:00:00Z").ref).toBeNull();
    expect(refLabel({ kind: "time-reply", answer: "accepted", at: "x" })).toBe("Accepted the proposed time");
    expect(chatContext([{ text: "Time: 2026-12-18T14:00:00Z" }])).toBeNull();
  });

  it("only proposes a time between an hour and 60 days away", () => {
    const now = new Date("2026-12-15T10:00:00Z");
    expect(proposalProblem(new Date("2026-12-15T10:30:00Z"), now)).toBe("Choose a time at least an hour from now.");
    expect(proposalProblem(new Date("2027-03-15T10:00:00Z"), now)).toBe("Choose a time within the next 60 days.");
    expect(proposalProblem(new Date("2026-12-18T14:00:00Z"), now)).toBeNull();
  });

  it("follows the other person's newest answer, and ignores the proposer's own replies", () => {
    const now = new Date("2026-12-15T10:00:00Z");
    const at = "2026-12-18T14:00:00Z";
    const proposal = { senderId: "a", at };
    const reply = (senderId: string, answer: string, createdAt: string) => ({ senderId, text: `Time reply: ${answer} ${at}`, createdAt });
    expect(timeStatus([], proposal, now)).toBe("waiting");
    expect(timeStatus([reply("b", "declined", "2026-12-15T11:00:00Z"), reply("b", "accepted", "2026-12-15T12:00:00Z")], proposal, now)).toBe("accepted");
    expect(timeStatus([reply("a", "accepted", "2026-12-15T11:00:00Z")], proposal, now)).toBe("waiting");
    expect(timeStatus([], proposal, new Date("2026-12-19T00:00:00Z"))).toBe("passed");
  });
});
