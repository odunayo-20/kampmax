import { AlertCircle, Check, Clock } from "lucide-react";

/**
 * Under the sender's own messages: "Sending…" until the server has it, "Not sent" if it failed, and a tick once
 * it is sent. The server does not say who has read a message in the list, so nothing here claims "read":
 * that would be a guess.
 */
export function MessageStatus({ isMine, delivery }: { isMine: boolean; delivery?: "sending" | "failed" }) {
  if (!isMine) return null;
  if (delivery === "sending") {
    return (
      <span className="inline-flex items-center gap-0.5">
        <Clock className="h-3 w-3" aria-hidden />
        Sending…
      </span>
    );
  }
  if (delivery === "failed") {
    return (
      <span className="inline-flex items-center gap-0.5 font-semibold">
        <AlertCircle className="h-3 w-3" aria-hidden />
        Not sent
      </span>
    );
  }
  return <Check className="h-3 w-3 text-current opacity-50" aria-label="Sent" aria-hidden={false} />;
}
