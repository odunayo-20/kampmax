import { describe, expect, it } from "vitest";
import { canOpenChat, purposeLabel } from "../case-chats";
import { canSeeSection } from "../permissions";

describe("opening a saved chat", () => {
  it("needs a reason from the list", () => {
    expect(canOpenChat("", "")).toBe(false);
    expect(canOpenChat("SCAM_CLAIM", "")).toBe(true);
  });

  it("needs a real note when the reason is something else", () => {
    expect(canOpenChat("OTHER", "")).toBe(false);
    expect(canOpenChat("OTHER", "hi")).toBe(false);
    expect(canOpenChat("OTHER", "  asked for a bribe  ")).toBe(true);
  });

  it("names the reasons in plain words", () => {
    expect(purposeLabel("FRAUD_CHECK")).toBe("Fraud check");
    expect(purposeLabel("UNKNOWN")).toBe("UNKNOWN");
  });
});

describe("the chat access log", () => {
  it("is for the Super Admin only", () => {
    expect(canSeeSection("SUPER_ADMIN", "chatAccess")).toBe(true);
    expect(canSeeSection("ADMIN", "chatAccess")).toBe(false);
    expect(canSeeSection("CAMPUS_ADMIN", "chatAccess")).toBe(false);
  });
});
