/**
 * Reporting and blocking in chat: the reasons offered and the words around them.
 * Same five reasons and wording as the mobile app (POST /conversations/:id/report, POST /users/:id/block).
 */

export type ChatReportReason = "SPAM" | "HARASSMENT" | "SCAM" | "INAPPROPRIATE" | "OTHER";

export const CHAT_REPORT_REASONS: { value: ChatReportReason; label: string }[] = [
  { value: "SPAM", label: "Spam" },
  { value: "HARASSMENT", label: "Harassment or abuse" },
  { value: "SCAM", label: "Scam or asks for money" },
  { value: "INAPPROPRIATE", label: "Inappropriate content" },
  { value: "OTHER", label: "Something else" },
];

export const CHAT_REPORT_DETAILS_MAX_CHARS = 500;

export const CHAT_REVIEW_NOTICE =
  "Keep payment and delivery in the app. Kampmax staff can read this chat if it is reported or an order is disputed.";

export const CHAT_REPORT_NOTE = "The other person isn't told who reported them. Kampmax staff will read your report.";

export const blockConfirm = (name: string) => ({
  title: `Block ${name}?`,
  body: "You won't get messages from them, and they can't message you. They are not told. You can unblock them later in Privacy and data.",
  confirmLabel: "Block",
});

export const blockDone = (name: string): string => `${name} is blocked.`;
