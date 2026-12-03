import { beforeEach, describe, expect, it, vi } from "vitest";

const postMock = vi.hoisted(() => vi.fn());
const getMock = vi.hoisted(() => vi.fn());
const storage = vi.hoisted(() => ({
  clearAuthTokens: vi.fn(),
  setAccessToken: vi.fn(),
}));

vi.mock("@/lib/api-client", () => ({ apiClient: { post: postMock, get: getMock } }));
vi.mock("@/lib/auth-storage", () => storage);

import { createApiAdminAuthService } from "../auth.api";

const operator = {
  id: "u1",
  name: "Ada Obi",
  email: "root@kampmax.test",
  role: "SUPER_ADMIN",
  title: "Super Admin",
  avatar: "AO",
  lastLoginAt: "2026-01-02T03:04:05.000Z",
  permissions: ["taxonomy.manage", "users.read"],
};

describe("live admin auth service", () => {
  const service = createApiAdminAuthService();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const apiError = (status: number, message = "x") =>
    Object.assign(new Error(message), { status });

  it("step 1 sends only the password and returns a challenge, never a session", async () => {
    postMock.mockResolvedValue({
      data: { mfa: { enrolled: true, challengeToken: "chal" } },
      error: null,
    });

    const result = await service.login({ email: "root@kampmax.test", password: "pw" });

    expect(postMock).toHaveBeenCalledWith("/admin/auth/login", {
      email: "root@kampmax.test",
      password: "pw",
    });
    expect(result).toEqual({ success: true, challengeToken: "chal", enrolled: true });
    expect(storage.setAccessToken).not.toHaveBeenCalled();
  });

  it("drops any previous session before signing in", async () => {
    postMock.mockResolvedValue({ data: null, error: apiError(401) });
    await service.login({ email: "a@b.co", password: "pw" });
    expect(storage.clearAuthTokens).toHaveBeenCalled();
    expect(storage.setAccessToken).not.toHaveBeenCalled();
  });

  it("maps 401 to invalid credentials and 403 to no operator access", async () => {
    postMock.mockResolvedValue({ data: null, error: apiError(401) });
    expect(await service.login({ email: "a@b.co", password: "bad" })).toMatchObject({
      success: false,
      code: "INVALID_CREDENTIALS",
    });

    postMock.mockResolvedValue({ data: null, error: apiError(403) });
    expect(await service.login({ email: "a@b.co", password: "pw" })).toMatchObject({
      success: false,
      code: "FORBIDDEN",
      message: "This account doesn't have operator access.",
    });
  });

  it("set-up returns the secret and otpauth URL for the QR code", async () => {
    postMock.mockResolvedValue({
      data: { secret: "ABCD", otpauthUrl: "otpauth://totp/x" },
      error: null,
    });
    expect(await service.startMfaSetup("chal")).toEqual({
      success: true,
      secret: "ABCD",
      otpauthUrl: "otpauth://totp/x",
    });
    expect(postMock).toHaveBeenCalledWith("/admin/auth/mfa/setup", { challengeToken: "chal" });
  });

  it("a correct code opens the session: token kept in memory, operator mapped incl. permissions", async () => {
    postMock.mockResolvedValue({
      data: { admin: operator, tokens: { accessToken: "acc" } },
      error: null,
    });

    const result = await service.verifyMfa({ challengeToken: "chal", code: " 123456 " });

    expect(postMock).toHaveBeenCalledWith("/admin/auth/mfa/verify", {
      challengeToken: "chal",
      code: "123456",
    });
    expect(storage.setAccessToken).toHaveBeenCalledWith("acc");
    expect(result).toMatchObject({
      success: true,
      token: "acc",
      admin: { id: "u1", role: "SUPER_ADMIN", campusId: null, permissions: ["taxonomy.manage", "users.read"] },
    });
    expect(result).not.toHaveProperty("backupCodes");
  });

  it("passes the one-time backup codes through after first set-up", async () => {
    postMock.mockResolvedValue({
      data: { admin: operator, tokens: { accessToken: "acc" }, backupCodes: ["aaaaa-bbbbb"] },
      error: null,
    });
    expect(await service.verifyMfa({ challengeToken: "c", code: "123456" })).toMatchObject({
      success: true,
      backupCodes: ["aaaaa-bbbbb"],
    });
  });

  it("tells a wrong code, an expired step 1, a lockout and a double set-up apart", async () => {
    postMock.mockResolvedValue({ data: null, error: apiError(401, "Invalid code") });
    expect(await service.verifyMfa({ challengeToken: "c", code: "000000" })).toMatchObject({
      success: false,
      code: "INVALID_CODE",
    });

    postMock.mockResolvedValue({ data: null, error: apiError(401, "Sign-in expired. Start again.") });
    expect(await service.verifyMfa({ challengeToken: "c", code: "000000" })).toMatchObject({
      success: false,
      code: "CHALLENGE_EXPIRED",
    });

    postMock.mockResolvedValue({ data: null, error: apiError(429, "Too many wrong codes. Try again in 15 minutes.") });
    expect(await service.verifyMfa({ challengeToken: "c", code: "000000" })).toMatchObject({
      success: false,
      code: "LOCKED",
      message: "Too many wrong codes. Try again in 15 minutes.",
    });

    postMock.mockResolvedValue({ data: null, error: apiError(409) });
    expect(await service.startMfaSetup("c")).toMatchObject({ success: false });

    postMock.mockResolvedValue({ data: null, error: apiError(409, "Your two-factor set-up can't be read on the server.") });
    expect(await service.verifyMfa({ challengeToken: "c", code: "123456" })).toMatchObject({
      success: false,
      message: "Your two-factor set-up can't be read on the server.",
    });
    expect(storage.setAccessToken).not.toHaveBeenCalled();
  });

  it("restores a session from the API, or reports none", async () => {
    getMock.mockResolvedValue({ data: { admin: operator }, error: null });
    expect(await service.getCurrentSession("ignored")).toMatchObject({
      admin: { id: "u1", permissions: expect.arrayContaining(["taxonomy.manage"]) },
    });

    getMock.mockResolvedValue({ data: null, error: Object.assign(new Error("x"), { status: 403 }) });
    expect(await service.getCurrentSession("ignored")).toBeNull();
  });

  it("survives an unreachable API instead of throwing", async () => {
    postMock.mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await service.login({ email: "a@b.co", password: "pw" })).toMatchObject({
      success: false,
      message: expect.stringContaining("Can't reach the server"),
    });
    expect(await service.verifyMfa({ challengeToken: "c", code: "123456" })).toMatchObject({
      success: false,
      message: expect.stringContaining("Can't reach the server"),
    });

    // A failed session check is not "signed out": it throws so the console keeps the session.
    getMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(service.getCurrentSession("t")).rejects.toThrow();

    getMock.mockResolvedValue({ data: null, error: Object.assign(new Error("x"), { status: 503 }) });
    await expect(service.getCurrentSession("t")).rejects.toThrow();
  });

  it("logs out on the server and clears local tokens even if the call fails", async () => {
    postMock.mockRejectedValue(new Error("network"));
    await expect(service.logout("tok")).resolves.toEqual({ success: true });
    expect(postMock).toHaveBeenCalledWith("/auth/logout", {});
    expect(storage.clearAuthTokens).toHaveBeenCalled();
  });

  it("offers no impersonation and no demo accounts", async () => {
    expect(await service.switchAccount("t", "x")).toMatchObject({ success: false, code: "FORBIDDEN" });
    expect(await service.listActiveAdmins()).toEqual([]);
    expect(service.getDemoCredentials()).toEqual([]);
  });
});
