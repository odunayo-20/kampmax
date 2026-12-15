import { describe, expect, it } from "vitest";
import {
  aboutProblem,
  blankForm,
  cardBody,
  formFromCard,
  habitLine,
  matchText,
  matchTone,
  moveInChoice,
  moveInDate,
  myRequestText,
  requestProblem,
  requestStatus,
  shareRentText,
  type MyRoommateCard,
} from "./roommates";

const NOW = new Date("2026-12-01T12:00:00Z");

describe("roommate cards", () => {
  it("keeps contact details out of a card and a first message", () => {
    for (const text of ["call 08012345678", "me@example.com", "see www.example.com", "add me on Instagram", "message me on WhatsApp"]) {
      expect(aboutProblem(text)).toMatch(/Keep phone numbers/);
      expect(requestProblem(`Hello ${text}`)).toMatch(/Keep phone numbers/);
    }
    expect(aboutProblem("300 level, quiet, study at night")).toBeNull();
    expect(aboutProblem("")).toBeNull();
    expect(aboutProblem("x".repeat(301))).toMatch(/under 300/);
  });

  it("needs a few words in a hello, and not too many", () => {
    expect(requestProblem("hi")).toMatch(/short hello/);
    expect(requestProblem("Hi, need a roommate")).toBeNull();
    expect(requestProblem("x".repeat(301))).toMatch(/under 300/);
  });

  it("turns move-in choices into a date and back", () => {
    expect(moveInDate("", NOW)).toBeUndefined();
    expect(moveInDate("30", NOW)).toBe("2026-12-31");
    expect(moveInChoice("2026-12-20", NOW)).toBe("30");
    expect(moveInChoice("2027-02-01", NOW)).toBe("90");
    expect(moveInChoice("2027-04-01", NOW)).toBe("180");
    expect(moveInChoice("2025-01-01", NOW)).toBe("");
    expect(moveInChoice(null, NOW)).toBe("");
  });

  it("sends only what was chosen", () => {
    const body = cardBody({ ...blankForm("c1"), maxRent: "150000", moveIn: "90", about: "  Quiet student  " }, NOW);
    expect(body).toEqual({ campusId: "c1", maxRent: 150000, moveInBy: "2027-03-01", genderPreference: "ANY", sleep: "FLEXIBLE", tidiness: "TIDY", visitors: "OK", smoking: "NO", about: "Quiet student" });
    const bare = cardBody(blankForm("c1"), NOW);
    expect("maxRent" in bare).toBe(false);
    expect("moveInBy" in bare).toBe(false);
    expect("about" in bare).toBe(false);
  });

  it("fills the form again from a saved card", () => {
    const card: MyRoommateCard = { id: "p", campusId: "c1", listingId: "l1", maxRent: 250000, moveInBy: "2026-12-20", genderPreference: "SAME", sleep: "EARLY", tidiness: "RELAXED", visitors: "FEW", smoking: "OK", about: "Hi", status: "OPEN", expiresAt: "2027-01-01", pendingRequests: 0 };
    const form = formFromCard(card, NOW);
    expect(form).toMatchObject({ maxRent: "250000", moveIn: "30", listingId: "l1" });
    expect(formFromCard({ ...card, maxRent: 270000 }, NOW).maxRent).toBe("");
  });

  it("reads in plain words", () => {
    expect(habitLine({ sleep: "EARLY", tidiness: "TIDY", visitors: "FEW", smoking: "NO" })).toBe("Early to bed · Keeps it tidy · Few visitors · No smoking");
    expect(matchText({ match: "Strong match", score: 90 })).toBe("Strong match · 90%");
    expect([matchTone(80), matchTone(60), matchTone(10)]).toEqual(["positive", "info", "neutral"]);
    expect(shareRentText(200000, (n) => `N${n}`)).toBe("Up to N200000 a year");
    expect(shareRentText(null, (n) => `N${n}`)).toBeNull();
  });

  it("says where a request stands from either side", () => {
    expect(requestStatus({ direction: "IN", status: "PENDING" }).label).toBe("Wants to chat");
    expect(requestStatus({ direction: "OUT", status: "PENDING" }).label).toBe("Waiting for an answer");
    expect(requestStatus({ direction: "OUT", status: "ACCEPTED" }).tone).toBe("positive");
    expect(myRequestText(null)).toBeNull();
    expect(myRequestText("PENDING")).toMatch(/Waiting/);
  });
});
