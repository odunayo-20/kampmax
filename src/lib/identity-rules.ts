/**
 * Who a person may say they are. A copy of the backend's identity rules
 * (kampmax-backend src/common/identity/identity-rules.ts) so a form can say
 * "no" at once. The server is the authority; keep wording identical.
 */

const BLOCKED_NAME_WORDS = new Set([
  "admin",
  "administrator",
  "test",
  "testing",
  "tester",
  "root",
  "support",
  "kampmax",
  "null",
  "undefined",
  "user",
  "username",
  "firstname",
  "lastname",
  "name",
  "unknown",
  "anonymous",
  "nobody",
  "moderator",
  "staff",
  "official",
  "fake",
  "demo",
  "sample",
  "example",
  "guest",
  "system",
  "bot",
]);

const NAME_WORD = /^[\p{L}\p{M}]+$/u;
const NAME_SHAPE = /^[\p{L}\p{M}]+(?:[ '’-][\p{L}\p{M}]+)*$/u;
const KEYBOARD_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"].flatMap((row) => [
  row,
  [...row].reverse().join(""),
]);
const LATIN_LETTERS = /^[a-z]+$/;
const VOWELS = /[aeiouy]/;

export const NAME_MESSAGES = {
  shape: "Use your real name: letters only, with a space, hyphen or apostrophe between parts",
  tooShort: "Your name needs at least 2 letters",
  tooLong: "That name is too long",
  repeated: "That does not look like a real name",
  blocked: "That name cannot be used. Please enter your real name",
} as const;

/** Lowercase, accents removed, look-alike digits and symbols turned back into letters, separators dropped. */
export function foldForMatch(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[0@]/g, (c) => (c === "0" ? "o" : "a"))
    .replace(/[1!|]/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/[5$]/g, "s")
    .replace(/7/g, "t")
    .replace(/[^a-z\p{L}]/gu, "");
}

function nameWords(value: string): string[] {
  return value.split(/[ '’-]+/).filter(Boolean);
}

/** `null` when the name looks like a person's; otherwise what to tell them. */
export function nameProblem(raw: unknown): string | null {
  if (typeof raw !== "string") return NAME_MESSAGES.shape;
  const name = raw.trim().replace(/\s+/g, " ");
  if (name.length > 60) return NAME_MESSAGES.tooLong;
  if (!NAME_SHAPE.test(name)) return NAME_MESSAGES.shape;

  const words = nameWords(name);
  const letters = words.join("");
  if ([...letters].length < 2) return NAME_MESSAGES.tooShort;

  for (const word of words) {
    if (!NAME_WORD.test(word)) return NAME_MESSAGES.shape;
    const folded = foldForMatch(word);
    if (/(.)\1\1/iu.test(word)) return NAME_MESSAGES.repeated;
    if (LATIN_LETTERS.test(folded)) {
      if (folded.length >= 3 && !VOWELS.test(folded)) return NAME_MESSAGES.repeated;
      if (folded.length >= 4 && KEYBOARD_ROWS.some((r) => r.includes(folded))) {
        return NAME_MESSAGES.repeated;
      }
    }
  }

  const compact = foldForMatch(name);
  if (
    compact.includes("kampmax") ||
    BLOCKED_NAME_WORDS.has(compact) ||
    words.some((w) => BLOCKED_NAME_WORDS.has(foldForMatch(w)))
  ) {
    return NAME_MESSAGES.blocked;
  }
  return null;
}

const RESERVED_USERNAMES = new Set([
  ...BLOCKED_NAME_WORDS,
  "help",
  "team",
  "info",
  "contact",
  "billing",
  "security",
  "service",
  "services",
  "mod",
  "owner",
  "ceo",
  "founder",
  "campus",
  "ambassador",
  "verified",
  "payments",
  "noreply",
  "postmaster",
  "webmaster",
  "abuse",
  "me",
  "everyone",
]);
const RUDE_ANYWHERE = ["fuck", "nigger", "nigga", "bitch", "whore"];
const RUDE_AS_WORD = new Set(["shit", "cunt", "pussy", "rapist"]);

const USERNAME_SHAPE = /^[a-z][a-z0-9._]{2,29}$/;

export const USERNAME_MESSAGES = {
  shape:
    "Username must be 3 to 30 characters: lowercase letters, numbers, dot or underscore, starting with a letter",
  separators: "Username cannot have two dots or underscores in a row, or end with one",
  reserved: "That username is not available",
} as const;

export function usernameProblem(raw: unknown): string | null {
  if (typeof raw !== "string") return USERNAME_MESSAGES.shape;
  const username = raw.trim().toLowerCase();
  if (!USERNAME_SHAPE.test(username)) return USERNAME_MESSAGES.shape;
  if (/[._]{2}/.test(username) || /[._]$/.test(username)) return USERNAME_MESSAGES.separators;
  const parts = username.split(/[._]/).filter(Boolean);
  const compact = foldForMatch(username);
  if (
    RESERVED_USERNAMES.has(compact) ||
    parts.some((p) => RESERVED_USERNAMES.has(foldForMatch(p))) ||
    compact.includes("kampmax") ||
    RUDE_ANYWHERE.some((w) => compact.includes(w)) ||
    parts.some((p) => RUDE_AS_WORD.has(foldForMatch(p)))
  ) {
    return USERNAME_MESSAGES.reserved;
  }
  return null;
}

/** Writes a phone number one way (+234...). Numbers from other countries keep their digits. */
export function normalizePhone(value: string): string {
  let digits = value.replace(/[\s().-]/g, "");
  if (digits.startsWith("00")) digits = `+${digits.slice(2)}`;
  if (digits.startsWith("+")) return digits;
  if (/^0\d{10}$/.test(digits)) return `+234${digits.slice(1)}`;
  if (/^[789]\d{9}$/.test(digits)) return `+234${digits}`;
  if (/^[1-9]\d{6,14}$/.test(digits)) return `+${digits}`;
  return digits;
}
