/**
 * How a place to live reads on a card, and what the search page says. The mobile app's lib/accommodation-search.ts
 * says the same things. Pure rules: no screens, no network.
 */

import { formatNaira } from "@/lib/utils";

export const FREQUENCY_SHORT: Record<string, string> = {
  ANNUALLY: "a year",
  BIANNUALLY: "every 6 months",
  PER_SEMESTER: "a semester",
  QUARTERLY: "every 3 months",
  MONTHLY: "a month",
  PER_NIGHT: "a night",
};

export const FURNISHING_TEXT: Record<string, string> = {
  FURNISHED: "Furnished",
  SEMI_FURNISHED: "Partly furnished",
  UNFURNISHED: "Unfurnished",
};

/** "₦250,000 a year". */
export function rentText(l: { rentAmount: number; paymentFrequency: string }): string {
  const per = FREQUENCY_SHORT[l.paymentFrequency];
  return per ? `${formatNaira(l.rentAmount)} ${per}` : formatNaira(l.rentAmount);
}

/** "Akoka, Yaba, Lagos". The street address is never part of a public listing. */
export function placeText(l: { neighbourhood: string | null; city: string; state: string }): string {
  return [l.neighbourhood, l.city, l.state].filter((x) => x && x.trim()).join(", ");
}

/** "2 bed · 1 bath · Furnished". */
export function factsText(l: { bedrooms: number; bathrooms: number; furnishingStatus: string }): string {
  const bed = l.bedrooms === 0 ? "Studio" : `${l.bedrooms} bed`;
  return [bed, `${l.bathrooms} bath`, FURNISHING_TEXT[l.furnishingStatus] ?? null].filter(Boolean).join(" · ");
}

/** The price split for a big number and a small label: { amount: "₦250,000", per: "a year" }. */
export function rentParts(l: { rentAmount: number; paymentFrequency: string }): { amount: string; per: string | null } {
  return { amount: formatNaira(l.rentAmount), per: FREQUENCY_SHORT[l.paymentFrequency] ?? null };
}

export type FactKind = "bed" | "bath" | "furnishing" | "sleeps";

/** The short facts on a card, each with the icon kind that goes with it: "2 beds", "1 bath", "Furnished". */
export function cardFacts(l: { bedrooms: number; bathrooms: number; furnishingStatus: string }): { kind: FactKind; text: string }[] {
  const facts: { kind: FactKind; text: string }[] = [
    { kind: "bed", text: l.bedrooms === 0 ? "Studio" : `${l.bedrooms} ${l.bedrooms === 1 ? "bed" : "beds"}` },
    { kind: "bath", text: `${l.bathrooms} ${l.bathrooms === 1 ? "bath" : "baths"}` },
  ];
  const furnishing = FURNISHING_TEXT[l.furnishingStatus];
  if (furnishing) facts.push({ kind: "furnishing", text: furnishing });
  return facts;
}

/** The four tiles at the top of a listing page. */
export function detailFacts(l: {
  bedrooms: number;
  bathrooms: number;
  occupancyCapacity: number;
  furnishingStatus: string;
}): { kind: FactKind; label: string; value: string }[] {
  return [
    { kind: "bed", label: "Bedrooms", value: l.bedrooms === 0 ? "Studio" : String(l.bedrooms) },
    { kind: "bath", label: "Bathrooms", value: String(l.bathrooms) },
    { kind: "sleeps", label: "Sleeps up to", value: String(l.occupancyCapacity) },
    { kind: "furnishing", label: "Furnishing", value: FURNISHING_TEXT[l.furnishingStatus] ?? l.furnishingStatus },
  ];
}

/** "650 m · about 8 min walk" close to campus, "3.2 km away" further out, null when the server did not measure. */
export function distanceLine(km: number | null | undefined): string | null {
  const far = distanceText(km);
  if (far === null || (km as number) > 2.5) return far;
  const metres = Math.max(50, Math.round(((km as number) * 1000) / 50) * 50);
  const minutes = Math.max(1, Math.round(metres / 80));
  return `${metres} m · about ${minutes} min walk`;
}

/** One place on the map: where it is (about 110 m), and enough to label it. */
export interface MapPin {
  id: string;
  title: string;
  rentAmount: number;
  paymentFrequency: string;
  verified: boolean;
  latitude: number;
  longitude: number;
}

export interface MapPins {
  items: MapPin[];
  /** Listings that match, with or without a position. */
  total: number;
  /** Matching listings that have a position. More than `items` when the map is capped. */
  mapped: number;
}

/** What to say under a map when it is not showing everything that matches. Null when it is. */
export function mapCoverageNote(pins: Pick<MapPins, "total" | "mapped"> & { shown: number }): string | null {
  const parts: string[] = [];
  if (pins.mapped > pins.shown) parts.push(`Showing the newest ${pins.shown} of ${pins.mapped} places on the map. Narrow your search to see the rest.`);
  const unmapped = pins.total - pins.mapped;
  if (unmapped > 0) parts.push(`${unmapped} ${unmapped === 1 ? "place has" : "places have"} no map position yet. They show in the list.`);
  return parts.length ? parts.join(" ") : null;
}

/** A link that opens the area (never the exact address) in the person's maps app. */
export function areaMapLink(point: { latitude: number; longitude: number } | null | undefined): string | null {
  if (!point || !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude)) return null;
  return `https://www.google.com/maps/search/?api=1&query=${point.latitude},${point.longitude}`;
}

/** "1.2 km away" when the server measured it, otherwise null. */
export function distanceText(km: number | null | undefined): string | null {
  if (typeof km !== "number" || !Number.isFinite(km) || km < 0) return null;
  return km < 1 ? `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m away` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km away`;
}

export const RENT_FILTERS: { id: string; label: string }[] = [
  { id: "", label: "Any rent" },
  { id: "100000", label: "Under ₦100k" },
  { id: "250000", label: "Under ₦250k" },
  { id: "500000", label: "Under ₦500k" },
  { id: "1000000", label: "Under ₦1M" },
];

/** Walking is about 80 m a minute, so 10 minutes is 0.8 km. */
export const DISTANCE_FILTERS: { id: string; label: string }[] = [
  { id: "", label: "Any distance" },
  { id: "0.8", label: "10 min walk" },
  { id: "1.6", label: "20 min walk" },
  { id: "5", label: "Within 5 km" },
];

/** The distance filter only applies near a campus; anything else is ignored rather than sent. */
export function cleanRadius(input: Pick<SearchInput, "campusId" | "radiusKm">): string {
  return input.campusId && DISTANCE_FILTERS.some((d) => d.id && d.id === input.radiusKm) ? (input.radiusKm as string) : "";
}

export const BEDROOM_FILTERS: { id: string; label: string }[] = [
  { id: "", label: "Any size" },
  { id: "1", label: "1+ bed" },
  { id: "2", label: "2+ beds" },
  { id: "3", label: "3+ beds" },
];

// ---------- searching and saved searches (the app's lib/accommodation-search.ts says the same) ----------

export type SearchSort = "newest" | "price_asc" | "price_desc" | "distance";

/** What the search page has chosen. Numbers are kept as text, as the person typed or tapped them. */
export interface SearchInput {
  text?: string;
  campusId?: string;
  category?: string;
  /** Naira, or "" for no limit. */
  maxRent?: string;
  /** At least this many bedrooms, or "" for any. */
  bedrooms?: string;
  /** How far from the campus, in km, as text. Only means something with `campusId`. */
  radiusKm?: string;
  /** Facility slugs; a place must have all of them. */
  amenities?: string[];
  /** Only listings the Kampmax team has verified. */
  verifiedOnly?: boolean;
  sort?: SearchSort | "";
}

export interface SavedSearch {
  id: string;
  name: string;
  filters: Record<string, unknown>;
  alertsEnabled: boolean;
  createdAt: string;
}

/** Facility slugs as the server takes them: lower case, no repeats, at most 10. */
export function cleanAmenities(list: readonly string[] | undefined): string[] {
  const ok = (list ?? []).map((a) => a.trim().toLowerCase()).filter((a) => /^[a-z0-9-]{1,80}$/.test(a));
  return [...new Set(ok)].slice(0, 10);
}

/** What is kept for a saved search: only what was chosen, never paging, sorting or where the person is standing. */
export function savedSearchFilters(input: SearchInput): Record<string, unknown> {
  const f: Record<string, unknown> = {};
  const text = (input.text ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
  if (text) f.q = text;
  if (input.campusId) f.campusId = input.campusId;
  if (input.category) f.category = input.category;
  if (cleanRadius(input)) f.radiusKm = Number(cleanRadius(input));
  if (/^\d{1,9}$/.test(input.maxRent ?? "")) f.maxRent = Number(input.maxRent);
  if (/^\d{1,2}$/.test(input.bedrooms ?? "")) f.bedrooms = Number(input.bedrooms);
  const amenities = cleanAmenities(input.amenities);
  if (amenities.length) f.amenities = amenities;
  if (input.verifiedOnly) f.verifiedOnly = true;
  return f;
}

/** The search a saved filter set stands for. Anything unexpected is ignored, so a stale link cannot break the page. */
export function inputFromSavedFilters(filters: unknown): SearchInput {
  const f = (filters && typeof filters === "object" ? filters : {}) as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? String(Math.floor(v)) : "");
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  return {
    text: str(f.q).slice(0, 100),
    campusId: str(f.campusId) || undefined,
    radiusKm: typeof f.radiusKm === "number" ? String(f.radiusKm) : "",
    category: str(f.category),
    maxRent: num(f.maxRent),
    bedrooms: num(f.bedrooms),
    amenities: Array.isArray(f.amenities) ? cleanAmenities(f.amenities.filter((a): a is string => typeof a === "string")) : [],
    verifiedOnly: f.verifiedOnly === true,
  };
}

/** Reads the `f` link parameter (a JSON filter set) that opens a search with a saved search already applied. */
export function inputFromLinkParam(raw: string | null | undefined): SearchInput {
  if (!raw) return {};
  try {
    return inputFromSavedFilters(JSON.parse(raw));
  } catch {
    return {};
  }
}

/** The one-line summary of a search: "Under ₦250k · 2+ beds · Security · Verified only". */
export function describeSearch(
  input: SearchInput,
  names: { categories?: { slug: string; name: string }[]; amenities?: { slug: string; name: string }[]; campusName?: string } = {}
): string {
  const parts: string[] = [];
  const text = (input.text ?? "").trim();
  if (text) parts.push(`"${text}"`);
  const category = names.categories?.find((c) => c.slug === input.category)?.name;
  if (category) parts.push(category);
  const rent = RENT_FILTERS.find((r) => r.id && r.id === input.maxRent)?.label;
  if (rent) parts.push(rent);
  else if (input.maxRent) parts.push(`Up to ₦${Number(input.maxRent).toLocaleString("en-NG")}`);
  const beds = BEDROOM_FILTERS.find((b) => b.id && b.id === input.bedrooms)?.label;
  if (beds) parts.push(beds);
  for (const slug of input.amenities ?? []) parts.push(names.amenities?.find((a) => a.slug === slug)?.name ?? slug);
  if (input.campusId) {
    const walk = DISTANCE_FILTERS.find((d) => d.id && d.id === cleanRadius(input))?.label;
    const campus = names.campusName ?? "campus";
    parts.push(walk ? `${walk} of ${campus}` : `Near ${campus}`);
  }
  if (input.verifiedOnly) parts.push("Verified only");
  return parts.join(" · ");
}

/** A name for a search the person did not name: its summary, cut to what the server accepts. */
export function defaultSearchName(summary: string): string {
  const name = summary.trim() || "My search";
  return name.length <= 80 ? name : `${name.slice(0, 77).trimEnd()}...`;
}

/** How many filters are on, for the Filters button. A facility counts one each. */
export function activeFilterCount(input: SearchInput): number {
  return (
    [input.maxRent, input.bedrooms, input.campusId, cleanRadius(input), input.verifiedOnly, input.sort && input.sort !== "newest" ? input.sort : ""].filter(Boolean).length +
    (input.amenities?.length ?? 0)
  );
}

/** The warning at the top of the search: housing is where students get scammed. */
export const HOUSING_SAFETY_NOTE =
  "Rooms, hostels and flats from verified agents. Contact stays on Kampmax, so never pay anyone before you have seen the place.";

export const HOUSING_LOAD_ERROR = { title: "Couldn't load places", text: "Check your connection and try again." };

export const HOUSING_EMPTY = { title: "No places match", text: "Try a different area, a higher rent or fewer filters." };

// ---------- a listing's page ----------

/** The warning on a listing's page, next to the agent. The app says the same. */
export const DETAIL_SAFETY_NOTE = "Keep payments and chats on Kampmax. Never pay before you have seen the place and met the agent.";

export const ADDRESS_NOTE = "The exact address is private. The agent shares it with you after you enquire.";

export const LISTING_GONE = "This place is no longer listed. It may have been taken, or the agent took it down.";

/** Photos only, over a secure link: a video in an image frame would show broken. */
export function photosOf<T extends { url: string; type: string }>(media: readonly T[]): T[] {
  return media.filter((m) => m.type !== "VIDEO" && /^https:\/\//i.test(m.url));
}

/** The charges that apply, then the total, for the "Cost up front" card. */
export function chargeRows(c: {
  rent: number;
  cautionFee: number;
  agencyFee: number;
  agreementFee: number;
  otherCharges: number;
  totalUpfront: number;
}): { label: string; value: string; bold?: boolean }[] {
  const rows = [
    { label: "Rent", amount: c.rent },
    { label: "Caution fee", amount: c.cautionFee },
    { label: "Agency fee", amount: c.agencyFee },
    { label: "Agreement fee", amount: c.agreementFee },
    { label: "Other charges", amount: c.otherCharges },
  ]
    .filter((r) => Number(r.amount) > 0)
    .map((r) => ({ label: r.label, value: formatNaira(Number(r.amount)) }));
  return [...rows, { label: "Total to pay up front", value: formatNaira(c.totalUpfront), bold: true }];
}

/** "Agent since March 2025". */
export function memberSinceText(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `Agent since ${d.toLocaleDateString("en-NG", { month: "long", year: "numeric" })}`;
}

/** "today", "yesterday" or "3 days ago", from the real date; null when the agent never confirmed. */
function confirmedAgo(iso: string | null | undefined, now: number): string | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  const days = Math.floor((now - t) / 86_400_000);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
}

/** "Agent confirmed it is available 3 days ago", for a listing's page. */
export function availabilityText(iso: string | null | undefined, now = Date.now()): string | null {
  const ago = confirmedAgo(iso, now);
  return ago ? `Agent confirmed it is available ${ago}` : null;
}

/** "Confirmed 3 days ago", short enough for a card. */
export function freshnessText(iso: string | null | undefined, now = Date.now()): string | null {
  const ago = confirmedAgo(iso, now);
  return ago ? `Confirmed ${ago}` : null;
}

/** What the "Verified listing" badge means, said the same on a card's sheet and on a listing's page. */
export const VERIFIED_LISTING_NOTE =
  "Kampmax checked that this place is real. The badge goes away if the agent changes the listing, until it is checked again.";

export const ENQUIRY_MIN = 10;
export const ENQUIRY_MAX = 1000;

export type ContactMethod = "IN_APP" | "PHONE" | "EMAIL";

export const CONTACT_CHOICES: { id: ContactMethod; label: string; consent: string }[] = [
  { id: "IN_APP", label: "Messages here", consent: "Nothing about you is shared. The agent replies in the app." },
  { id: "PHONE", label: "Phone call", consent: "Your account phone number is shown to this agent so they can call you." },
  { id: "EMAIL", label: "Email", consent: "Your account email address is shown to this agent so they can write to you." },
];

export function enquiryProblem(message: string): string | null {
  const t = message.trim();
  if (t.length < ENQUIRY_MIN) {
    return `Say a little more (at least ${ENQUIRY_MIN} characters), for example whether it is still free and when you could move in.`;
  }
  if (t.length > ENQUIRY_MAX) return `Keep it under ${ENQUIRY_MAX} characters.`;
  return null;
}

/** A phone choice needs a phone on the account; the server refuses otherwise, so say it first. */
export function contactProblem(
  method: ContactMethod,
  user: { phone?: string | null; email?: string | null } | null | undefined
): string | null {
  if (method === "PHONE" && !(user?.phone ?? "").trim()) return "Add a phone number to your profile to be contacted by phone.";
  if (method === "EMAIL" && !(user?.email ?? "").trim()) return "Add an email address to your profile to be contacted by email.";
  return null;
}

/** The server answers 409 with the id of the enquiry that is already open. Reads it from whatever shape arrived. */
export function existingEnquiryId(data: unknown): string | null {
  const find = (o: unknown): string | null => {
    if (!o || typeof o !== "object") return null;
    const rec = o as Record<string, unknown>;
    if (typeof rec.enquiryId === "string" && /^[0-9a-f-]{36}$/i.test(rec.enquiryId)) return rec.enquiryId;
    return find(rec.data) ?? find(rec.message);
  };
  return find(data);
}

export const REPORT_MAX = 1000;

export function reportProblem(reason: string, description: string, reasons: readonly string[]): string | null {
  if (!reasons.includes(reason)) return "Choose why you are reporting this.";
  if (description.trim().length > REPORT_MAX) return `Keep the details under ${REPORT_MAX} characters.`;
  if (reason === "OTHER" && description.trim().length < 5) return "Tell us a little about what is wrong.";
  return null;
}

/**
 * What to show when saving, enquiring or reporting fails. The server's reason is shown when it is a short refusal
 * meant for people (400, 409 or 422); anything else gets a plain sentence.
 */
export function describeHousingError(error: unknown): string {
  const e = (error ?? {}) as { status?: number; message?: string };
  const text = e.message?.trim() ?? "";
  if ((e.status === 400 || e.status === 409 || e.status === 422) && text && text.length <= 200) return text;
  if (e.status === 401) return "Please sign in again.";
  return "That didn't go through. Check your connection and try again.";
}
