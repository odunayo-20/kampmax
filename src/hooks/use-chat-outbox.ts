"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import { alreadySent, chatOutbox, newOutboxItem, outboxFor, useChatOutboxState, type OutboxItem } from "@/lib/chat-outbox";
import { MESSAGES_PAGE_SIZE } from "@/config/messaging";
import { getFriendlyErrorMessage } from "@/lib/error-messages";
import { messageKeys } from "@/lib/query-keys";
import { fetchMessagesPage, sendMessageApi } from "@/services/messages-api";

/**
 * One chat's sending side. A message appears in the thread at once as "Sending…"; once the server has it the
 * thread is read again and the local copy goes. If it fails it stays, with a way to try again, so nothing is lost.
 */
export function useChatOutbox(conversationId: string) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const queryClient = useQueryClient();
  const saved = useChatOutboxState(userId);

  async function deliver(item: OutboxItem) {
    chatOutbox.patch(item.localId, { status: "sending", error: undefined });
    try {
      await sendMessageApi(item.conversationId, item.text);
      // Read the thread again before the local copy goes, so the message never vanishes for a moment.
      await queryClient.invalidateQueries({ queryKey: messageKeys.all });
      chatOutbox.remove(item.localId);
    } catch (error) {
      chatOutbox.patch(item.localId, { status: "failed", error: getFriendlyErrorMessage(error) });
    }
  }

  return {
    items: outboxFor(saved.items, conversationId),
    draft: saved.drafts[conversationId] ?? "",
    setDraft: (text: string) => chatOutbox.setDraft(conversationId, text),
    send(text: string) {
      const item = newOutboxItem(conversationId, text);
      chatOutbox.add(item);
      void deliver(item);
    },
    async retry(item: OutboxItem) {
      chatOutbox.patch(item.localId, { status: "sending", error: undefined });
      try {
        // The first try may have got through with only the answer lost: look before sending a second time.
        const newest = await fetchMessagesPage(item.conversationId, 1, MESSAGES_PAGE_SIZE);
        if (alreadySent(item, newest.items, userId)) {
          chatOutbox.remove(item.localId);
          void queryClient.invalidateQueries({ queryKey: messageKeys.all });
          return;
        }
      } catch {
        // Could not look: send anyway, the person asked for it.
      }
      await deliver(item);
    },
    discard: (item: OutboxItem) => chatOutbox.remove(item.localId),
  };
}
