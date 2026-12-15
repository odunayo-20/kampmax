/**
 * Things a message can point at: a product, an order, or a place. Each is one line at the end of the text
 * (like the service line the web already adds), and the chat shows it as a card. The line carries only an id
 * or a coordinate, never a price or a status: the card is loaded fresh, so a forged line can show nothing
 * the viewer could not already open. No screens, no network.
 */

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const PRODUCT_LINE = new RegExp(`^Product: /marketplace/(${UUID})[ \\t\\r]*$`, 'im');
const ORDER_LINE = new RegExp(`^Order: /orders/(${UUID})[ \\t\\r]*$`, 'im');
const PLACE_LINE = /^Place: (-?\d{1,2}(?:\.\d{1,6})?),(-?\d{1,3}(?:\.\d{1,6})?)[ \t\r]*$/im;
const ISO = '\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z';
const TIME_LINE = new RegExp(`^Time: (${ISO})[ \\t\\r]*$`, 'im');
const TIME_REPLY_LINE = new RegExp(`^Time reply: (accepted|declined) (${ISO})[ \\t\\r]*$`, 'im');
const SERVICE_LINE = new RegExp(`^Service: /freelancers/services/(${UUID})[ \\t\\r]*$`, 'im');

export type ChatRef =
  | { kind: 'product'; id: string }
  | { kind: 'order'; id: string }
  | { kind: 'service'; id: string }
  | { kind: 'place'; lat: number; lng: number }
  /** A time to meet that one person proposes and the other answers. */
  | { kind: 'time'; at: string }
  | { kind: 'time-reply'; answer: 'accepted' | 'declined'; at: string };

/** A reference that is a card for something that exists elsewhere in the app (not a time, which has its own card). */
export type CardRef = Exclude<ChatRef, { kind: 'time' | 'time-reply' }>;

export const isCardRef = (ref: ChatRef | null): ref is CardRef => !!ref && ref.kind !== 'time' && ref.kind !== 'time-reply';

const LABEL: Record<ChatRef['kind'], string> = { product: 'Shared a product', order: 'Shared an order', service: 'Shared a service', place: 'Shared a location', time: 'Proposed a time', 'time-reply': 'Answered a proposed time' };

/** What a message that is only a reference reads as in the inbox and the "Sending…" bubble. */
export const refLabel = (ref: ChatRef): string => (ref.kind === 'time-reply' ? (ref.answer === 'accepted' ? 'Accepted the proposed time' : "Can't make the proposed time") : LABEL[ref.kind]);

/** About 11 metres: enough to find a meeting spot, not a doorstep. */
export const roundCoord = (n: number): number => Math.round(n * 10_000) / 10_000;

/** The moment as `2026-12-18T14:00:00Z` (the one form a time line is written in), or null when it is not a real moment. */
function isoSeconds(value: string): string | null {
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function validPlace(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

/** The line to add to a message for this reference. Throws on an id that is not a UUID or a place off the map. */
export function refLine(ref: ChatRef): string {
  if (ref.kind === 'time' || ref.kind === 'time-reply') {
    const at = isoSeconds(ref.at);
    if (!at) throw new Error('Invalid time');
    return ref.kind === 'time' ? `Time: ${at}` : `Time reply: ${ref.answer} ${at}`;
  }
  if (ref.kind === 'place') {
    if (!validPlace(ref.lat, ref.lng)) throw new Error('Invalid place');
    return `Place: ${roundCoord(ref.lat)},${roundCoord(ref.lng)}`;
  }
  if (!new RegExp(`^${UUID}$`, 'i').test(ref.id)) throw new Error('Invalid id');
  const id = ref.id.toLowerCase();
  if (ref.kind === 'product') return `Product: /marketplace/${id}`;
  if (ref.kind === 'order') return `Order: /orders/${id}`;
  return `Service: /freelancers/services/${id}`;
}

/** The message text with the reference line added after any words. */
export function withRef(text: string, ref: ChatRef): string {
  return [text.trim(), refLine(ref)].filter(Boolean).join('\n\n');
}

/** Splits a message into its words and the reference it carries (only the first one counts). */
export function splitRef(raw: string): { body: string; ref: ChatRef | null } {
  const found = [
    { re: PRODUCT_LINE, make: (m: RegExpExecArray): ChatRef => ({ kind: 'product', id: m[1].toLowerCase() }) },
    { re: ORDER_LINE, make: (m: RegExpExecArray): ChatRef => ({ kind: 'order', id: m[1].toLowerCase() }) },
    { re: SERVICE_LINE, make: (m: RegExpExecArray): ChatRef => ({ kind: 'service', id: m[1].toLowerCase() }) },
    { re: TIME_REPLY_LINE, make: (m: RegExpExecArray): ChatRef | null => (isoSeconds(m[2]) ? { kind: 'time-reply', answer: m[1] as 'accepted' | 'declined', at: m[2] } : null) },
    { re: TIME_LINE, make: (m: RegExpExecArray): ChatRef | null => (isoSeconds(m[1]) ? { kind: 'time', at: m[1] } : null) },
    {
      re: PLACE_LINE,
      make: (m: RegExpExecArray): ChatRef | null => (validPlace(Number(m[1]), Number(m[2])) ? { kind: 'place', lat: Number(m[1]), lng: Number(m[2]) } : null),
    },
  ]
    .map(({ re, make }) => {
      const m = re.exec(raw);
      const ref = m ? make(m) : null;
      return m && ref ? { m, ref } : null;
    })
    .filter((x): x is { m: RegExpExecArray; ref: ChatRef } => x !== null)
    .sort((a, b) => a.m.index - b.m.index)[0];
  if (!found) return { body: raw, ref: null };
  const { m, ref } = found;
  const body = (raw.slice(0, m.index) + raw.slice(m.index + m[0].length)).replace(/\n{3,}/g, '\n\n').trim();
  return { body, ref };
}

/**
 * What the conversation is about: the newest product, order or service anyone shared (a place is where to meet, not
 * what is being discussed). Takes messages newest first.
 */
export function chatContext(messages: readonly { text: string; deleted?: boolean }[]): Extract<ChatRef, { kind: 'product' | 'order' | 'service' }> | null {
  for (const m of messages) {
    if (m.deleted) continue;
    const { ref } = splitRef(m.text);
    if (ref && (ref.kind === 'product' || ref.kind === 'order' || ref.kind === 'service')) return ref;
  }
  return null;
}

/** A link that opens the place in the phone's maps app or the browser. */
export const mapsUrl = (lat: number, lng: number): string => `https://www.google.com/maps/search/?api=1&query=${roundCoord(lat)},${roundCoord(lng)}`;

/** An id from anywhere untrusted (a link, a route parameter): the lower-cased id if it is exactly one UUID, else null. */
export function chatRefId(value: unknown): string | null {
  return typeof value === 'string' && new RegExp(`^${UUID}$`, 'i').test(value) ? value.toLowerCase() : null;
}

/** Room a message must leave for a reference line (a blank line plus the longest line). */
export const REF_LINE_RESERVE = `Service: /freelancers/services/${'0'.repeat(36)}`.length + 2;

/** One-tap first messages for a chat opened from a product. Each goes out together with the product. */
export const PRODUCT_QUESTIONS = ['Is this still available?', "What's your last price?", 'Can I see it today?'] as const;

const MIN_AHEAD_MS = 60 * 60_000;
const MAX_AHEAD_MS = 60 * 24 * 60 * 60_000;

/** Why this moment cannot be proposed, or null when it can: at least an hour away and within 60 days. */
export function proposalProblem(at: Date, now: Date = new Date()): string | null {
  if (Number.isNaN(at.getTime())) return 'That is not a valid date and time.';
  const ahead = at.getTime() - now.getTime();
  if (ahead < MIN_AHEAD_MS) return 'Choose a time at least an hour from now.';
  if (ahead > MAX_AHEAD_MS) return 'Choose a time within the next 60 days.';
  return null;
}

export type TimeStatus = 'waiting' | 'accepted' | 'declined' | 'passed';

/**
 * Where a proposed time stands: the other person's newest answer, otherwise waiting, or passed once the time
 * has gone by unanswered. The proposer's own replies never count, so nobody can accept their own proposal.
 */
export function timeStatus(
  messages: readonly { senderId: string; text: string; createdAt: string; deleted?: boolean }[],
  proposal: { senderId: string; at: string },
  now: Date = new Date(),
): TimeStatus {
  const answers = messages
    .filter((m) => !m.deleted && m.senderId !== proposal.senderId)
    .map((m) => ({ m, ref: splitRef(m.text).ref }))
    .filter((x) => x.ref?.kind === 'time-reply' && x.ref.at === proposal.at)
    .sort((a, b) => b.m.createdAt.localeCompare(a.m.createdAt));
  const newest = answers[0]?.ref;
  if (newest?.kind === 'time-reply') return newest.answer;
  return new Date(proposal.at).getTime() < now.getTime() ? 'passed' : 'waiting';
}
