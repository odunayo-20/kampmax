import { describe, expect, it } from "vitest";
import { birthdayForInput, pickOccasion, shouldAskBirthday, type OccasionItem } from "./occasions";

const now = Date.UTC(2026, 11, 14, 12, 0, 0);
const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();
const item = (id: string, kind: string | null, h: number, read = false): OccasionItem => ({
  id,
  title: id,
  body: "",
  data: kind ? { kind } : null,
  readAt: read ? hoursAgo(0) : null,
  createdAt: hoursAgo(h),
});

describe("pickOccasion", () => {
  it("shows nothing when there is no occasion message", () => {
    expect(pickOccasion([], now)).toBeNull();
    expect(pickOccasion([item("order", null, 1), item("gift", "gift", 1)], now)).toBeNull();
  });

  it("picks the newest unread one and skips read ones", () => {
    expect(pickOccasion([item("week", "week-start", 20), item("bday", "birthday", 2)], now)?.id).toBe("bday");
    expect(pickOccasion([item("bday", "birthday", 2, true)], now)).toBeNull();
  });

  it("lets each kind go stale: a birthday after a day, a Monday note after two, a new month after three", () => {
    expect(pickOccasion([item("b", "birthday", 25)], now)).toBeNull();
    expect(pickOccasion([item("b", "birthday", 23)], now)?.id).toBe("b");
    expect(pickOccasion([item("w", "week-start", 49)], now)).toBeNull();
    expect(pickOccasion([item("w", "week-start", 47)], now)?.id).toBe("w");
    expect(pickOccasion([item("m", "month-start", 73)], now)).toBeNull();
    expect(pickOccasion([item("m", "month-start", 71)], now)?.id).toBe("m");
  });

  it("ignores a broken date", () => {
    expect(pickOccasion([{ ...item("x", "birthday", 1), createdAt: "soon" }], now)).toBeNull();
  });
});

describe("shouldAskBirthday", () => {
  const day = 24 * 3_600_000;

  it("asks someone with no birthday who has not said no", () => {
    expect(shouldAskBirthday({ dateOfBirth: null }, undefined, now)).toBe(true);
    expect(shouldAskBirthday({}, undefined, now)).toBe(true);
  });

  it("never asks someone who already gave one", () => {
    expect(shouldAskBirthday({ dateOfBirth: "1999-05-15" }, undefined, now)).toBe(false);
  });

  it("stays quiet for a month after not now, then asks again", () => {
    expect(shouldAskBirthday({ dateOfBirth: null }, now - 29 * day, now)).toBe(false);
    expect(shouldAskBirthday({ dateOfBirth: null }, now - 30 * day, now)).toBe(true);
  });
});

describe("birthdayForInput", () => {
  it("gives the date box a plain date, with or without a time", () => {
    expect(birthdayForInput("1999-05-15")).toBe("1999-05-15");
    expect(birthdayForInput("1999-05-15T00:00:00.000Z")).toBe("1999-05-15");
    expect(birthdayForInput(null)).toBe("");
    expect(birthdayForInput(undefined)).toBe("");
  });
});
