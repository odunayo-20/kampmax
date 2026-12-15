import { apiClient, type ApiError } from "@/lib/api-client";
import type { Invite, ReferralOverview } from "@/lib/referrals";

function failure(error: ApiError | null, fallback: string): Error {
  return new Error(error?.message || fallback);
}

/** GET /referrals/me: my invite code, progress and credit. */
export async function fetchReferralOverview(): Promise<ReferralOverview> {
  const { data, error } = await apiClient.get<ReferralOverview>("/referrals/me");
  if (error || !data) throw failure(error, "Could not load your invites.");
  return data;
}

/** GET /referrals/me/invites: the friends I invited and where each stands. */
export async function fetchInvites(): Promise<Invite[]> {
  const { data, error } = await apiClient.get<Invite[]>("/referrals/me/invites");
  if (error || !data) throw failure(error, "Could not load the friends you invited.");
  return data;
}

/** POST /referrals/attach: enter a friend's code. */
export async function attachInviteCode(code: string): Promise<void> {
  const { error } = await apiClient.post("/referrals/attach", { code });
  if (error) throw failure(error, "That code could not be used.");
}
