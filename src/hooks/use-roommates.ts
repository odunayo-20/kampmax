"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import type { RoommateStatus } from "@/lib/roommates";
import { accommodationApi } from "@/services/accommodation";

const ROOT = ["accommodation", "roommates"] as const;

/** My roommate card (null when I have none). Guests have none and nothing is requested for them. */
export function useMyRoommateCard() {
  const { status } = useAuth();
  return useQuery({ queryKey: [...ROOT, "me"], queryFn: () => accommodationApi.myRoommateCard(), enabled: status === "authenticated" });
}

/** People who fit, best first. Only asked for once I have a card: the server shows cards only to people who made one. */
export function useRoommates(listingId: string | undefined, enabled: boolean) {
  return useQuery({ queryKey: [...ROOT, "list", listingId ?? null], queryFn: () => accommodationApi.roommates(listingId), enabled });
}

export function useRoommateRequests() {
  const { status } = useAuth();
  return useQuery({ queryKey: [...ROOT, "requests"], queryFn: () => accommodationApi.roommateRequests(), enabled: status === "authenticated" });
}

/** Everything done to a card or a request. Each one re-reads what the server holds, so the screens never drift. */
export function useRoommateActions() {
  const queryClient = useQueryClient();
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ROOT });
  return {
    save: useMutation({ mutationFn: (body: Record<string, unknown>) => accommodationApi.saveRoommateCard(body), onSuccess: refresh }),
    setStatus: useMutation({ mutationFn: (status: RoommateStatus) => accommodationApi.setRoommateStatus(status), onSuccess: refresh }),
    send: useMutation({
      mutationFn: ({ postId, message }: { postId: string; message: string }) => accommodationApi.sendRoommateRequest(postId, message),
      onSuccess: refresh,
    }),
    answer: useMutation({
      mutationFn: ({ id, action }: { id: string; action: "ACCEPT" | "DECLINE" }) => accommodationApi.answerRoommateRequest(id, action),
      onSuccess: refresh,
    }),
    report: useMutation({
      mutationFn: ({ postId, reason, description }: { postId: string; reason: string; description?: string }) =>
        accommodationApi.reportRoommateCard(postId, { reason, description }),
    }),
    withdraw: useMutation({ mutationFn: (id: string) => accommodationApi.withdrawRoommateRequest(id), onSuccess: refresh }),
  };
}
