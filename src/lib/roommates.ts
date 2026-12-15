/**
 * Finding a roommate: the card a student makes, how another person's card reads, and the wording around it. Pure
 * rules, no screens or network. The mobile app"s lib/roommates.ts says the same things; the server"s
 * roommate-rules.ts does the matching, so this file only names and checks.
 */

import type { Tone } from "@/lib/accommodation-enquiry";

export type RoommateStatus = "OPEN" | "PAUSED" | "CLOSED";
export type RoommateRequestStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "WITHDRAWN";

/** My own card, as the server returns it. */
export interface MyRoommateCard {
  id: string;
  campusId: string;
  listingId: string | null;
  maxRent: number | null;
  moveInBy: string | null;
  genderPreference: "ANY" | "SAME";
  sleep: string;
  tidiness: string;
  visitors: string;
  smoking: string;
  about: string | null;
  status: RoommateStatus;
  expiresAt: string;
  pendingRequests: number;
}

/** Someone else's card, with how well it fits mine. */
export interface RoommateCard {
  id: string;
  name: string;
  listingId: string | null;
  listingTitle: string | null;
  maxRent: number | null;
  moveInBy: string | null;
  sleep: string;
  tidiness: string;
  visitors: string;
  smoking: string;
  about: string | null;
  score: number;
  match: string;
  myRequest: RoommateRequestStatus | null;
}

export interface RoommateRequest {
  id: string;
  direction: "IN" | "OUT";
  name: string;
  message: string;
  status: RoommateRequestStatus;
  conversationId: string | null;
  createdAt: string;
}

/** What the form sends. Empty strings mean "not sure". */
export interface RoommateForm {
  campusId: string;
  listingId?: string;
  maxRent: string;
  moveIn: string;
  genderPreference: "ANY" | "SAME";
  sleep: string;
  tidiness: string;
  visitors: string;
  smoking: string;
  about: string;
}

type Option = { id: string; label: string };

export const SLEEP_OPTIONS: Option[] = [
  { id: "EARLY", label: "Early to bed" },
  { id: "LATE", label: "Night owl" },
  { id: "FLEXIBLE", label: "Flexible" },
];
export const TIDINESS_OPTIONS: Option[] = [
  { id: "TIDY", label: "Keeps it tidy" },
  { id: "RELAXED", label: "Relaxed about mess" },
];
export const VISITOR_OPTIONS: Option[] = [
  { id: "FEW", label: "Few visitors" },
  { id: "OK", label: "Visitors are fine" },
];
export const SMOKING_OPTIONS: Option[] = [
  { id: "NO", label: "No smoking" },
  { id: "OK", label: "Smoking is fine" },
];
export const GENDER_OPTIONS: { id: "ANY" | "SAME"; label: string }[] = [
  { id: "ANY", label: "Anyone" },
  { id: "SAME", label: "Same gender only" },
];
/** The most a student can pay for their share of a year's rent. */
export const SHARE_RENT_OPTIONS: Option[] = [
  { id: "", label: "Not sure" },
  { id: "100000", label: "Up to ₦100k" },
  { id: "150000", label: "Up to ₦150k" },
  { id: "250000", label: "Up to ₦250k" },
  { id: "400000", label: "Up to ₦400k" },
];
/** When they need to move in, as days from today. */
export const MOVE_IN_OPTIONS: Option[] = [
  { id: "", label: "Not sure" },
  { id: "30", label: "Within a month" },
  { id: "90", label: "Within 3 months" },
  { id: "180", label: "Within 6 months" },
];

export const ROOMMATE_ABOUT_MAX = 300;
export const ROOMMATE_REQUEST_MIN = 5;
export const ROOMMATE_REQUEST_MAX = 300;

export const ROOMMATE_INTRO = "Make a card, see people on your campus who fit how you live, and say hello. You only share what is on the card. Phone numbers stay private until you both agree to chat.";
/** What a person can tell the team about a card. The ids are the server's. */
export const ROOMMATE_REPORT_REASONS: { id: "CONTACT_DETAILS" | "SCAM" | "HARASSMENT" | "FAKE" | "OTHER"; label: string }[] = [
  { id: "CONTACT_DETAILS", label: "Phone, email or link" },
  { id: "SCAM", label: "Asks for money" },
  { id: "HARASSMENT", label: "Harassment" },
  { id: "FAKE", label: "Fake card" },
  { id: "OTHER", label: "Something else" },
];
export const ROOMMATE_REPORT_MAX = 500;
export const ROOMMATE_REPORT_THANKS = "Thank you. The team will look at this card.";

export const ROOMMATE_SAFETY_NOTE = "Meet in a public place first and bring a friend. Never send money to someone you have not met. You can block or report anyone from the chat.";
export const ROOMMATE_EMPTY = { title: "No one yet", text: "Nobody on your campus matches right now. Check again later, or loosen your card." };

const MS_DAY = 86_400_000;

/** The date to send for a move-in choice ("2027-01-10"), or undefined for "not sure". */
export function moveInDate(days: string, now: Date = new Date()): string | undefined {
  const n = Number(days);
  if (!days || !Number.isFinite(n) || n <= 0) return undefined;
  return new Date(now.getTime() + n * MS_DAY).toISOString().slice(0, 10);
}

/** The choice a saved date falls closest to, so the form can show it again. A past or missing date is "not sure". */
export function moveInChoice(date: string | null, now: Date = new Date()): string {
  if (!date) return "";
  const days = (Date.parse(date) - now.getTime()) / MS_DAY;
  if (!Number.isFinite(days) || days < 0) return "";
  if (days <= 30) return "30";
  if (days <= 90) return "90";
  if (days <= 180) return "180";
  return "";
}

const label = (options: Option[], id: string): string => options.find((o) => o.id === id)?.label ?? "";

/** "Early to bed · Keeps it tidy · Few visitors · No smoking". */
export function habitLine(c: Pick<RoommateCard, "sleep" | "tidiness" | "visitors" | "smoking">): string {
  return [label(SLEEP_OPTIONS, c.sleep), label(TIDINESS_OPTIONS, c.tidiness), label(VISITOR_OPTIONS, c.visitors), label(SMOKING_OPTIONS, c.smoking)].filter(Boolean).join(" · ");
}

/** "Strong match · 90%". */
export const matchText = (c: Pick<RoommateCard, "match" | "score">): string => `${c.match} · ${c.score}%`;

export function matchTone(score: number): Tone {
  if (score >= 75) return "positive";
  if (score >= 50) return "info";
  return "neutral";
}

/** The same rule the server applies: no phone numbers, emails, links or "message me on...". */
export function contactDetailProblem(text: string): string | null {
  const t = text.trim();
  if (/\d[\d\s().-]{6,}\d/.test(t) || /@/.test(t) || /https?:\/\/|www\./i.test(t) || /\b(whats\s?app|telegram|t\.me|instagram|snapchat|call me|dm me)\b/i.test(t)) {
    return "Keep phone numbers, emails and links out of this. You can share them in the chat once you both agree.";
  }
  return null;
}

export function aboutProblem(about: string): string | null {
  if (about.trim().length > ROOMMATE_ABOUT_MAX) return `Keep it under ${ROOMMATE_ABOUT_MAX} characters.`;
  return about.trim() ? contactDetailProblem(about) : null;
}

export function requestProblem(message: string): string | null {
  const t = message.trim();
  if (t.length < ROOMMATE_REQUEST_MIN) return "Write a short hello.";
  if (t.length > ROOMMATE_REQUEST_MAX) return `Keep it under ${ROOMMATE_REQUEST_MAX} characters.`;
  return contactDetailProblem(t);
}

/** A card's one-line price: "Up to ₦200,000 a year", or nothing when they did not say. */
export function shareRentText(maxRent: number | null, format: (n: number) => string): string | null {
  return maxRent ? `Up to ${format(maxRent)} a year` : null;
}

/** Where a request stands, from the side reading it. */
export function requestStatus(r: Pick<RoommateRequest, "direction" | "status">): { label: string; tone: Tone } {
  switch (r.status) {
    case "PENDING":
      return r.direction === "IN" ? { label: "Wants to chat", tone: "attention" } : { label: "Waiting for an answer", tone: "info" };
    case "ACCEPTED":
      return { label: "Accepted", tone: "positive" };
    case "DECLINED":
      return { label: "Declined", tone: "neutral" };
    default:
      return { label: "Withdrawn", tone: "neutral" };
  }
}

/** What a card already says about my request to it, for its button. */
export function myRequestText(status: RoommateRequestStatus | null): string | null {
  if (status === "PENDING") return "You said hello. Waiting for an answer.";
  if (status === "ACCEPTED") return "Accepted. Open your requests to chat.";
  if (status === "DECLINED") return "Not this time.";
  return null;
}

/** The body the server takes, from the form. */
export function cardBody(f: RoommateForm, now: Date = new Date()): Record<string, unknown> {
  return {
    campusId: f.campusId,
    ...(f.listingId ? { listingId: f.listingId } : {}),
    ...(f.maxRent ? { maxRent: Number(f.maxRent) } : {}),
    ...(moveInDate(f.moveIn, now) ? { moveInBy: moveInDate(f.moveIn, now) } : {}),
    genderPreference: f.genderPreference,
    sleep: f.sleep,
    tidiness: f.tidiness,
    visitors: f.visitors,
    smoking: f.smoking,
    ...(f.about.trim() ? { about: f.about.trim() } : {}),
  };
}

/** The form for a card I already have. */
export function formFromCard(c: MyRoommateCard, now: Date = new Date()): RoommateForm {
  return {
    campusId: c.campusId,
    listingId: c.listingId ?? undefined,
    maxRent: c.maxRent && SHARE_RENT_OPTIONS.some((o) => o.id === String(c.maxRent)) ? String(c.maxRent) : "",
    moveIn: moveInChoice(c.moveInBy, now),
    genderPreference: c.genderPreference,
    sleep: c.sleep,
    tidiness: c.tidiness,
    visitors: c.visitors,
    smoking: c.smoking,
    about: c.about ?? "",
  };
}

/** A fresh form: the most common answers, nothing chosen for money or dates. */
export const blankForm = (campusId: string, listingId?: string): RoommateForm => ({
  campusId,
  listingId,
  maxRent: "",
  moveIn: "",
  genderPreference: "ANY",
  sleep: "FLEXIBLE",
  tidiness: "TIDY",
  visitors: "OK",
  smoking: "NO",
  about: "",
});
