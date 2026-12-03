import { beforeEach, describe, expect, it, vi } from "vitest";

const postMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api-client", () => ({
  apiClient: { post: postMock, get: vi.fn(), delete: vi.fn() },
}));

import { teamService } from "../team.api";

const apiError = (status: number, message: string) => Object.assign(new Error(message), { status });

beforeEach(() => vi.clearAllMocks());

describe("team service", () => {
  it("invites a new person with their name, email and role", async () => {
    postMock.mockResolvedValue({ data: null, error: null });
    await teamService.invite({
      firstName: "Ada",
      lastName: "Obi",
      email: "ada@example.com",
      role: "CAMPUS_ADMIN",
      campusId: "c1",
    });
    expect(postMock).toHaveBeenCalledWith("/admin/team/invitations", {
      firstName: "Ada",
      lastName: "Obi",
      email: "ada@example.com",
      role: "CAMPUS_ADMIN",
      campusId: "c1",
    });
  });

  it("passes the server's reason when the email is already used", async () => {
    postMock.mockResolvedValue({
      data: null,
      error: apiError(409, "That email is already used on Kampmax."),
    });
    await expect(
      teamService.invite({ firstName: "A", lastName: "B", email: "a@b.co", role: "ADMIN" })
    ).rejects.toThrow("That email is already used on Kampmax.");
  });

  it("removing a member reports whether their account was deactivated", async () => {
    postMock.mockResolvedValue({ data: { deactivated: true }, error: null });
    await expect(teamService.removeMember("u/1", "pw")).resolves.toEqual({ deactivated: true });
    expect(postMock).toHaveBeenCalledWith("/admin/team/members/u%2F1/remove", { password: "pw" });
  });

  it("accepting returns the role and the sign-in email", async () => {
    postMock.mockResolvedValue({ data: { role: "ADMIN", email: "ada@example.com" }, error: null });
    await expect(teamService.accept({ token: "t", password: "p" })).resolves.toEqual({
      role: "ADMIN",
      email: "ada@example.com",
    });
    expect(postMock).toHaveBeenCalledWith("/admin/team/invitations/accept", { token: "t", password: "p" });
  });

  it("accepting surfaces an invalid link", async () => {
    postMock.mockResolvedValue({ data: null, error: apiError(400, "This invitation is not valid.") });
    await expect(teamService.accept({ token: "t", password: "p" })).rejects.toThrow("not valid");
  });
});
