import { apiClient, type ApiError } from "@/lib/api-client";

/**
 * Live /admin/team client (AdminTeamController).
 *
 * Joining the console takes two people: a Super Admin invites an existing
 * account by email, and the owner of that account accepts with their password.
 * The invitation link is only emailed to the account; the API never returns it.
 */

export type InvitableRole = "ADMIN" | "SUPER_ADMIN" | "CAMPUS_ADMIN";
export type InvitationStatus = "pending" | "accepted" | "revoked" | "expired";

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: InvitableRole;
  /** For a Campus Admin: the campus they are limited to. */
  campusName: string | null;
  lastLoginAt: string | null;
  /** Whether they finished setting up their authenticator app. */
  mfaEnabled: boolean;
}

export interface TeamInvitation {
  id: string;
  name: string;
  email: string;
  role: InvitableRole;
  campusName: string | null;
  status: InvitationStatus;
  invitedBy: string;
  createdAt: string;
  expiresAt: string;
}

export interface CampusOption {
  id: string;
  label: string;
}

export const ROLE_LABELS: Record<InvitableRole, string> = {
  ADMIN: "Admin",
  SUPER_ADMIN: "Super Admin",
  CAMPUS_ADMIN: "Campus Admin",
};

function fail(error: ApiError, fallback: string): never {
  if (error.status === 401) {
    throw new Error("You're signed out. Sign in again to continue.");
  }
  if (error.status === 403) {
    throw new Error(error.message || "Only a Super Admin can manage the team.");
  }
  throw new Error(error.message || fallback);
}

export const teamService = {
  async listMembers(): Promise<TeamMember[]> {
    const { data, error } = await apiClient.get<TeamMember[]>("/admin/team/members");
    if (error) fail(error, "Couldn't load the team.");
    return data;
  },

  async listInvitations(): Promise<TeamInvitation[]> {
    const { data, error } = await apiClient.get<TeamInvitation[]>(
      "/admin/team/invitations"
    );
    if (error) fail(error, "Couldn't load invitations.");
    return data;
  },

  async listCampuses(): Promise<CampusOption[]> {
    const { data, error } = await apiClient.get<CampusOption[]>("/admin/users/campuses");
    if (error) fail(error, "Couldn't load campuses.");
    return data;
  },

  async invite(input: {
    email: string;
    role: InvitableRole;
    campusId?: string;
  }): Promise<void> {
    const { error } = await apiClient.post("/admin/team/invitations", input);
    if (error) fail(error, "Couldn't send the invitation.");
  },

  async revoke(id: string): Promise<void> {
    const { error } = await apiClient.delete(
      `/admin/team/invitations/${encodeURIComponent(id)}`
    );
    if (error) fail(error, "Couldn't cancel the invitation.");
  },

  /** Takes the console role away. Needs the acting Super Admin's own password. */
  async removeMember(id: string, password: string): Promise<void> {
    const { error } = await apiClient.post(
      `/admin/team/members/${encodeURIComponent(id)}/remove`,
      { password }
    );
    if (error) fail(error, "Couldn't remove them from the team.");
  },

  /** Called by the invited person, signed out. */
  async accept(input: { token: string; password: string }): Promise<{ role: InvitableRole }> {
    const { data, error } = await apiClient.post<
      { token: string; password: string },
      { role: InvitableRole }
    >("/admin/team/invitations/accept", input);
    if (error) throw new Error(error.message || "Couldn't accept the invitation.");
    return data;
  },
};
