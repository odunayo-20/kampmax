import { describe, expect, it } from "vitest";
import {
  NAME_MESSAGES,
  USERNAME_MESSAGES,
  nameProblem,
  normalizePhone,
  usernameProblem,
} from "../identity-rules";

describe("nameProblem", () => {
  it.each(["Chukwuemeka", "Ng'ang'a", "Ann-Marie", "O'Neil", "Adaeze", "Ng", "José", "李明"])(
    "accepts %s",
    (name) => expect(nameProblem(name)).toBeNull()
  );

  it.each(["Admin", "TESTING", "A d m i n", "Ad min"])("blocks the reserved word %s", (name) =>
    expect(nameProblem(name)).toBe(NAME_MESSAGES.blocked)
  );

  it("blocks leet-swapped and brand names", () => {
    expect(nameProblem("T3st")).toBe(NAME_MESSAGES.shape);
    expect(nameProblem("Kampmaxer")).toBe(NAME_MESSAGES.blocked);
  });

  it.each(["aaa", "bcdfg", "qwerty", "asdf"])("rejects the keyboard mash %s", (name) =>
    expect(nameProblem(name)).toBe(NAME_MESSAGES.repeated)
  );

  it("rejects digits, symbols, single letters and emoji by shape or length", () => {
    expect(nameProblem("adm1n")).toBe(NAME_MESSAGES.shape);
    expect(nameProblem("John3")).toBe(NAME_MESSAGES.shape);
    expect(nameProblem("😀😀")).toBe(NAME_MESSAGES.shape);
    expect(nameProblem("1")).toBe(NAME_MESSAGES.shape);
    expect(nameProblem("x")).toBe(NAME_MESSAGES.tooShort);
    expect(nameProblem("a".repeat(61))).toBe(NAME_MESSAGES.tooLong);
  });
});

describe("usernameProblem", () => {
  it.each(["john.doe", "ada_99"])("accepts %s", (u) => expect(usernameProblem(u)).toBeNull());

  it("lowercases and trims before checking", () => {
    expect(usernameProblem("  John.Doe ")).toBeNull();
  });

  it.each(["admin", "adm1n", "Admin_x", "kampmax_help"])("reserves %s", (u) =>
    expect(usernameProblem(u)).toBe(USERNAME_MESSAGES.reserved)
  );

  it("rejects doubled or trailing separators and bad starts", () => {
    expect(usernameProblem("john__doe")).toBe(USERNAME_MESSAGES.separators);
    expect(usernameProblem("john.")).toBe(USERNAME_MESSAGES.separators);
    expect(usernameProblem("9lives")).toBe(USERNAME_MESSAGES.shape);
    expect(usernameProblem("ab")).toBe(USERNAME_MESSAGES.shape);
  });
});

describe("normalizePhone", () => {
  it("writes every Nigerian form as +234", () => {
    expect(normalizePhone("08012345678")).toBe("+2348012345678");
    expect(normalizePhone("2348012345678")).toBe("+2348012345678");
    expect(normalizePhone("8012345678")).toBe("+2348012345678");
    expect(normalizePhone("+234 801 234 5678")).toBe("+2348012345678");
  });
});
