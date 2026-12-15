import { describe, it, expect } from "vitest";
import { afterRestart, alreadySent, draftPreview, newOutboxItem, outboxFor } from "../chat-outbox";

const at = (iso: string) => new Date(iso);

describe("chat outbox", () => {
  it("starts a new message as sending, with an id of its own", () => {
    const a = newOutboxItem("c1", "hi", at("2026-12-15T10:00:00Z"), () => 0.1);
    const b = newOutboxItem("c1", "hi", at("2026-12-15T10:00:00Z"), () => 0.9);
    expect(a.status).toBe("sending");
    expect(a.localId).not.toBe(b.localId);
  });

  it("gives a chat only its own unsent messages, oldest first", () => {
    const one = newOutboxItem("c1", "one", at("2026-12-15T10:00:00Z"));
    const two = newOutboxItem("c1", "two", at("2026-12-15T10:01:00Z"));
    const other = newOutboxItem("c2", "x", at("2026-12-15T10:02:00Z"));
    expect(outboxFor([two, other, one], "c1").map((i) => i.text)).toEqual(["one", "two"]);
  });

  it("offers a send again after a reload instead of calling it still sending", () => {
    const failed = { ...newOutboxItem("c1", "b"), status: "failed" as const, error: "No connection" };
    const out = afterRestart([newOutboxItem("c1", "a"), failed]);
    expect(out.map((i) => i.status)).toEqual(["failed", "failed"]);
    expect(out[1].error).toBe("No connection");
  });

  it("skips a retry when the first try already reached the server", () => {
    const item = { text: "Is it available?", createdAt: "2026-12-15T10:00:00Z" };
    const sent = { senderId: "me", text: "Is it available? ", createdAt: "2026-12-15T10:00:02Z" };
    expect(alreadySent(item, [sent], "me")).toBe(true);
    expect(alreadySent(item, [{ ...sent, senderId: "them" }], "me")).toBe(false);
    expect(alreadySent(item, [{ ...sent, text: "Something else" }], "me")).toBe(false);
    expect(alreadySent(item, [{ ...sent, createdAt: "2026-12-15T09:00:00Z" }], "me")).toBe(false);
    expect(alreadySent(item, [sent], null)).toBe(false);
  });

  it("shows a draft on one line in the inbox, and nothing for a blank one", () => {
    expect(draftPreview("  hello\n there  ")).toBe("hello there");
    expect(draftPreview("   ")).toBeNull();
    expect(draftPreview(undefined)).toBeNull();
  });
});
