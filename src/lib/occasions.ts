/**
 * The birthday, new-month and Monday messages on Home: which one to show, and whether to ask for a birthday.
 * Same rules as the app, so both say the same things. The messages are ordinary notifications (data.kind says which).
 * Pure.
 */

export interface OccasionItem {
  id: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** How long each kind stays on Home after it arrives, so a Monday note does not sit there all week. */
const FRESH_FOR_MS: Record<string, number> = {
  birthday: DAY_MS,
  "month-start": 3 * DAY_MS,
  "week-start": 2 * DAY_MS,
};

/** The newest unread, still-fresh occasion message, or null. */
export function pickOccasion<T extends OccasionItem>(items: readonly T[], now: number = Date.now()): T | null {
  let best: T | null = null;
  let bestAt = -Infinity;
  for (const n of items) {
    const kind = typeof n.data?.kind === "string" ? n.data.kind : "";
    const fresh = FRESH_FOR_MS[kind];
    const at = Date.parse(n.createdAt);
    if (fresh === undefined || n.readAt !== null || !Number.isFinite(at) || now - at > fresh || at > now + HOUR_MS) continue;
    if (at > bestAt) {
      best = n;
      bestAt = at;
    }
  }
  return best;
}

const ASK_AGAIN_MS = 30 * DAY_MS;

/** Ask for a birthday only when the profile has none, and not within a month of "not now". */
export function shouldAskBirthday(
  profile: { dateOfBirth?: string | null },
  dismissedAt?: number,
  now: number = Date.now(),
): boolean {
  if (profile.dateOfBirth) return false;
  return dismissedAt === undefined || now - dismissedAt >= ASK_AGAIN_MS;
}

/** A saved birth date ("1999-05-15", or with a time) as the date box wants it ("1999-05-15"). Empty when unset. */
export function birthdayForInput(saved?: string | null): string {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(saved ?? "");
  return m ? m[1]! : "";
}
