"use client";

import { ChangeEvent, FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { SendHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChatOutbox } from "@/hooks/use-chat-outbox";
import { MESSAGE_MAX_LENGTH } from "@/config/messaging";
import { SERVICE_MARKER_RESERVE, withServiceMarker } from "@/services/service-share";
import type { FreelancerService } from "@/types/freelancer-services";
import { ServiceSummary } from "./ServiceCard";
import { ShareMenu, type ShareTarget } from "./ShareMenu";
import { PRODUCT_QUESTIONS, REF_LINE_RESERVE, withRef, type ChatRef } from "@/lib/chat-refs";
import { ChatRefCard } from "./ChatRefCard";
import { X } from "lucide-react";

const DRAFT_SAVE_MS = 400;

interface MessageComposerProps {
  conversationId: string;
  /** A service riding along with the next message (see useStagedService). */
  stagedService?: FreelancerService | null;
  onClearService?: () => void;
  /** Who the chat is with, for the "+" menu (products, orders). Left out, the menu offers only a location. */
  share?: ShareTarget;
  /** The product this chat was opened from, riding along with the next message. */
  stagedProductId?: string | null;
  onClearProduct?: () => void;
}

/**
 * Compose and send a plain-text message.
 *
 * - Enter sends; Shift+Enter inserts a newline. The Send button also submits.
 * - The draft is trimmed and capped at MESSAGE_MAX_LENGTH.
 * - Sending clears the box at once: the message shows in the thread as "Sending…" and, if it fails, stays there
 *   with a "Try again" (see useChatOutbox), so nothing typed is ever lost.
 * - What is typed is kept in this browser per chat, so leaving the chat or closing the tab keeps the draft.
 */
export function MessageComposer({ conversationId, stagedService, onClearService, share, stagedProductId, onClearProduct }: MessageComposerProps) {
  const outbox = useChatOutbox(conversationId);
  const [draft, setDraft] = useState(outbox.draft);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const latest = useRef({ draft, save: outbox.setDraft });

  // The service marker travels inside the message, so the text leaves room for it.
  const maxLength = MESSAGE_MAX_LENGTH - (stagedService ? SERVICE_MARKER_RESERVE : 0) - (stagedProductId ? REF_LINE_RESERVE : 0);
  const text = draft.slice(0, maxLength);

  useEffect(() => {
    latest.current = { draft, save: outbox.setDraft };
    const timer = setTimeout(() => outbox.setDraft(draft), DRAFT_SAVE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  // Leaving the chat saves what is in the box right away.
  useEffect(() => () => latest.current.save(latest.current.draft), []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [text]);

  function handleSend() {
    const trimmed = text.trim();
    if (!trimmed && !stagedService && !stagedProductId) return;
    if (stagedService) outbox.send(withServiceMarker(trimmed, stagedService.id));
    else if (stagedProductId) outbox.send(withRef(trimmed, { kind: "product", id: stagedProductId }));
    else outbox.send(trimmed);
    setDraft("");
    if (stagedService) onClearService?.();
    if (stagedProductId) onClearProduct?.();
  }

  /** A ready-made question goes out at once, together with the product. */
  function askAbout(question: string) {
    if (!stagedProductId) return;
    outbox.send(withRef(question, { kind: "product", id: stagedProductId }));
    onClearProduct?.();
  }

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
    setDraft(event.target.value);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter during IME composition confirms the candidate, it must not send.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    handleSend();
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    handleSend();
  }

  const overLimit = text.length >= maxLength;

  return (
    <form onSubmit={handleSubmit} className="border-t border-kampmax-border bg-white px-3 py-2.5 sm:px-4">
      {stagedService && (
        <div className="mb-2">
          <ServiceSummary service={stagedService} onRemove={onClearService} />
        </div>
      )}
      {stagedProductId && !stagedService && (
        <div className="mb-2">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <ChatRefCard chatRef={{ kind: "product", id: stagedProductId }} asSeller={false} compact />
            </div>
            <button
              type="button"
              onClick={onClearProduct}
              aria-label="Remove the product from this message"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-kampmax-text-secondary hover:bg-kampmax-muted"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {PRODUCT_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => askAbout(q)}
                className="rounded-full border border-primary-100 bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-700 hover:bg-primary-100"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-end gap-2">
        <ShareMenu
          target={share ?? { vendorId: null, asSeller: false, peerUserId: "", peerName: "" }}
          onShare={(ref: ChatRef) => outbox.send(withRef("", ref))}
        />
        <label htmlFor="message-input" className="sr-only">
          Message
        </label>
        <textarea
          id="message-input"
          ref={textareaRef}
          value={text}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          rows={1}
          maxLength={maxLength}
          placeholder={stagedService ? "Add a message about this service..." : "Type a message..."}
          className={cn(
            "flex-1 resize-none rounded-xl border border-kampmax-border bg-kampmax-bg/40 px-3.5 py-2.5 text-sm",
            "placeholder:text-kampmax-text-secondary/60",
            "focus:outline-none focus:border-kampmax-blue focus:ring-1 focus:ring-kampmax-blue/30",
            "max-h-32 overflow-y-auto"
          )}
        />
        <button
          type="submit"
          disabled={!text.trim() && !stagedService && !stagedProductId}
          aria-label="Send message"
          className={cn(
            "h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors",
            "bg-kampmax-blue text-white hover:bg-kampmax-blue/90",
            "disabled:opacity-50 disabled:hover:bg-kampmax-blue disabled:cursor-not-allowed"
          )}
        >
          <SendHorizontal className="h-5 w-5" aria-hidden />
        </button>
      </div>

      <div className="mt-1 flex items-center justify-between text-[10px] text-kampmax-text-secondary/70">
        <span>Enter to send &middot; Shift+Enter for a new line</span>
        <span className={cn(overLimit && "font-semibold text-kampmax-error")}>
          {text.length}/{maxLength}
        </span>
      </div>
    </form>
  );
}