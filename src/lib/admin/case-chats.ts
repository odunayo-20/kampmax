export type CaseChatPurpose = "DISPUTE_REVIEW" | "SCAM_CLAIM" | "SAFETY" | "FRAUD_CHECK" | "OTHER";

export const CASE_CHAT_PURPOSES: { value: CaseChatPurpose; label: string }[] = [
  { value: "DISPUTE_REVIEW", label: "Reviewing a dispute" },
  { value: "SCAM_CLAIM", label: "Checking a scam or off-app payment claim" },
  { value: "SAFETY", label: "Safety or harassment report" },
  { value: "FRAUD_CHECK", label: "Fraud check" },
  { value: "OTHER", label: "Something else (say what)" },
];

export const purposeLabel = (value: string): string =>
  CASE_CHAT_PURPOSES.find((p) => p.value === value)?.label ?? value;

export const CASE_TYPE_LABELS: Record<string, string> = {
  SUPPORT_TICKET: "Support ticket",
  ORDER: "Order",
  ENGAGEMENT: "Contract",
  BOOKING: "Booking",
  ACCOMMODATION_REPORT: "Listing report",
};

export const SCOPE_LABELS: Record<string, string> = {
  window: "Around the case",
  full: "Whole saved thread",
  live: "Live thread",
};

export const MIN_NOTE = 5;

export const canOpenChat = (purpose: CaseChatPurpose | "", note: string): boolean =>
  purpose !== "" && (purpose !== "OTHER" || note.trim().length >= MIN_NOTE);
