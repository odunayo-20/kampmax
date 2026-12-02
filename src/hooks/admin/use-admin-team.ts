"use client";

// TanStack Query wrappers over the live team & invitations API.
// Inviting or cancelling refreshes the whole ["admin", "team"] tree.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { teamService, type InvitableRole } from "@/services/admin/team.api";

const ROOT = ["admin", "team"] as const;

export function useTeamMembers() {
  return useQuery({
    queryKey: [...ROOT, "members"],
    queryFn: () => teamService.listMembers(),
  });
}

export function useTeamInvitations() {
  return useQuery({
    queryKey: [...ROOT, "invitations"],
    queryFn: () => teamService.listInvitations(),
  });
}

export function useTeamCampuses() {
  return useQuery({
    queryKey: [...ROOT, "campuses"],
    queryFn: () => teamService.listCampuses(),
    staleTime: 5 * 60_000,
  });
}

export function useInviteOperator() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string; role: InvitableRole; campusId?: string }) =>
      teamService.invite(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ROOT });
    },
  });
}

export function useRemoveMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      teamService.removeMember(id, password),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ROOT });
    },
  });
}

export function useRevokeInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => teamService.revoke(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ROOT });
    },
  });
}
