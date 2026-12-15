import type { Conversation } from "@/types";

/** Which side of a chat the signed-in person is on, and who the other person is. */
export function chatSide(conversation: Conversation, userId: string) {
  const isStoreChat = conversation.type === "vendor_chat";
  const peerUserId = conversation.participants.find((p) => p !== userId) ?? "";
  return {
    /** The store's own side of a store chat: orders and products are seen from the seller's point of view. */
    asSeller: isStoreChat && conversation.participantRoles?.[userId] === "VENDOR",
    vendorId: isStoreChat ? (conversation.vendorId ?? null) : null,
    peerUserId,
    peerName: (conversation.participantNames?.[peerUserId] ?? conversation.vendorName ?? "").trim(),
  };
}
