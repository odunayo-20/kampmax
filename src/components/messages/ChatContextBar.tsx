"use client";

import { chatContext } from "@/lib/chat-refs";
import type { Message } from "@/types";
import { ChatRefCard } from "./ChatRefCard";

/** What this chat is about, pinned above the thread: the newest product, order or service anyone shared in it. */
export function ChatContextBar({ messages, asSeller }: { messages: readonly Message[]; asSeller: boolean }) {
  // The thread is oldest first; the newest share counts.
  const context = chatContext([...messages].reverse());
  if (!context) return null;
  return (
    <div className="flex-shrink-0 border-b border-kampmax-border bg-white px-3 py-2 sm:px-4">
      <ChatRefCard chatRef={context} asSeller={asSeller} compact />
    </div>
  );
}
