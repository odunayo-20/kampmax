import { Flag, Package } from "lucide-react";
import { Message } from "@/types";
import { cn, formatNaira } from "@/lib/utils";
import { parseOfferId } from "@/services/offers-api";
import { splitServiceMarker } from "@/services/service-share";
import { MessageText } from "./MessageText";
import { MessageStatus } from "./MessageStatus";
import { OfferCard } from "./OfferCard";
import { ServiceCard } from "./ServiceCard";
import { ChatRefCard } from "./ChatRefCard";
import { isCardRef, splitRef, timeStatus } from "@/lib/chat-refs";
import { TimeCard, timeText } from "./TimeCard";
import { formatMessageTime, getOrderStatusLabel } from "./message-utils";

interface MessageItemProps {
  message: Message;
  isMine: boolean;
  /** Restarts rounded corners when the following message has a different sender. */
  showTail: boolean;
  /** Reports this one message; offered only on the other person's messages. */
  onReport?: (messageId: string) => void;
  /** Set on a message the server has not confirmed yet. */
  delivery?: "sending" | "failed";
  /** The signed-in person is the store's side of this chat (for the order cards). */
  asSeller?: boolean;
  /** The thread, for where a proposed time stands, and what answering one does. */
  thread?: readonly Message[];
  peerName?: string;
  onTimeAnswer?: (answer: "accepted" | "declined", at: string) => void;
}

/**
 * A single message bubble. All content is plain text (no raw HTML); seeded
 * shared-product/order cards render read-only with a placeholder icon and NO
 * navigation — the backend must supply a verified reference+URL before any
 * link is added (backend gap). `img` previews render in a loading="lazy" img
 * only for stored image URLs the backend actually serves; there is no
 * client-side upload path today.
 */
export function MessageItem({ message, isMine, showTail, onReport, delivery, asSeller, thread, peerName, onTimeAnswer }: MessageItemProps) {
  const offerId = parseOfferId(message.text);
  // A message is an offer card OR text with a shared service, never both.
  const shared = offerId ? null : splitServiceMarker(message.text);
  const serviceId = shared?.serviceId ?? null;
  // A shared product, order or place is a card of its own, loaded from the viewer's side.
  const sharedRef = offerId || shared?.serviceId ? null : splitRef(message.text);
  const card = sharedRef && isCardRef(sharedRef.ref) && sharedRef.ref.kind !== "service" ? { body: sharedRef.body, ref: sharedRef.ref } : null;
  const timeRef = sharedRef?.ref?.kind === "time" || sharedRef?.ref?.kind === "time-reply" ? sharedRef.ref : null;
  const bodyText = card ? card.body : timeRef ? (sharedRef?.body ?? "") : shared ? shared.body : message.text;
  const hasCard = !!message.sharedProduct || !!message.sharedOrder || !!offerId || !!serviceId || !!card || timeRef?.kind === "time";
  // Offer cards keep their own light panel on both sides of the thread.
  const onLight = !isMine || !!offerId || timeRef?.kind === "time";
  const bubbleBase = "relative max-w-[78%] px-3.5 py-2 text-sm shadow-sm";
  const bubbleShape = isMine
    ? cn("rounded-2xl", showTail ? "rounded-br-md" : "rounded-br-sm")
    : cn("rounded-2xl", showTail ? "rounded-bl-md" : "rounded-bl-sm");
  const bubbleColor = onLight
    ? "bg-white text-kampmax-text border border-kampmax-border"
    : "bg-kampmax-blue text-white";

  return (
    <div className={cn("group flex items-center gap-1", isMine ? "justify-end" : "justify-start")}>
      <div className={cn(bubbleBase, bubbleShape, bubbleColor, hasCard && "max-w-[85%] sm:max-w-[70%]", delivery === "sending" && "opacity-70", delivery === "failed" && "ring-2 ring-kampmax-error/60")}>
        {message.sharedProduct ? (
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-kampmax-muted flex items-center justify-center flex-shrink-0">
              <Package className="h-5 w-5 text-kampmax-text-secondary" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-kampmax-text-secondary">
                Shared product
              </p>
              <p className="font-semibold truncate">{message.sharedProduct.title}</p>
              <p className="text-xs text-kampmax-text-secondary">
                {formatNaira(message.sharedProduct.price)} &middot; {message.sharedProduct.condition}
              </p>
            </div>
          </div>
        ) : message.sharedOrder ? (
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0">
              <span className="block w-11 h-11 rounded-lg bg-kampmax-muted" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-kampmax-text-secondary">
                Order update
              </p>
              <p className="font-semibold truncate">{message.sharedOrder.id}</p>
              <p className="text-xs text-kampmax-text-secondary">
                {getOrderStatusLabel(message.sharedOrder.status)} &middot; {formatNaira(message.sharedOrder.total)}
              </p>
            </div>
          </div>
        ) : offerId ? (
          <OfferCard offerId={offerId} />
        ) : (
          <>
            {bodyText && <MessageText text={bodyText} />}
            {timeRef?.kind === "time" && (
              <div className={bodyText ? "mt-2" : undefined}>
                <TimeCard
                  at={timeRef.at}
                  mine={isMine}
                  peerName={peerName ?? ""}
                  status={timeStatus(thread ?? [], { senderId: message.senderId, at: timeRef.at })}
                  onAnswer={onTimeAnswer ? (answer) => onTimeAnswer(answer, timeRef.at) : undefined}
                />
              </div>
            )}
            {timeRef?.kind === "time-reply" && (
              <p className="font-medium">
                {timeRef.answer === "accepted" ? "Accepted" : "Can't make it"}: {timeText(timeRef.at)}
              </p>
            )}
            {card?.ref && (
              <div className={bodyText ? "mt-2" : undefined}>
                <ChatRefCard chatRef={card.ref} asSeller={!!asSeller} />
              </div>
            )}
            {serviceId && (
              <div className={bodyText ? "mt-2" : undefined}>
                <ServiceCard serviceId={serviceId} />
              </div>
            )}
            {message.imageUrl && (
              <img
                src={message.imageUrl}
                alt="Shared image"
                loading="lazy"
                className="mt-1.5 rounded-xl max-h-64 w-full object-cover"
              />
            )}
          </>
        )}

        <div
          className={cn(
            "mt-1 flex items-center justify-end gap-1 text-[10px] leading-none",
            onLight ? "text-kampmax-text-secondary/70" : "text-white/70"
          )}
        >
          <time dateTime={message.createdAt}>{formatMessageTime(message.createdAt)}</time>
          <MessageStatus isMine={isMine && !offerId} delivery={delivery} />
        </div>
      </div>
      {!isMine && onReport && (
        <button
          type="button"
          onClick={() => onReport(message.id)}
          aria-label="Report this message"
          className="rounded p-1 text-kampmax-text-secondary opacity-0 hover:text-kampmax-error focus-visible:opacity-100 group-hover:opacity-100"
        >
          <Flag className="h-3.5 w-3.5" aria-hidden />
        </button>
      )}
    </div>
  );
}