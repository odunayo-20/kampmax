import { beforeEach, describe, expect, it, vi } from "vitest";

const post = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api-client", () => ({ apiClient: { post, get: vi.fn() } }));
const setAccessToken = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth-storage", () => ({ setAccessToken, clearAuthTokens: vi.fn() }));

import { EMAIL_NOT_VERIFIED, forgotPassword, login, register, resendVerification, verifyEmail } from "../auth";

const user = { id: "u1", email: "ada@gmail.com", firstName: "Ada", lastName: "Obi", username: "ada" };
const signUp = {
  email: "ada@gmail.com",
  username: "ada",
  firstName: "Ada",
  lastName: "Obi",
  password: "x",
  phone: "+2348012345678",
  website: "",
};

beforeEach(() => {
  post.mockReset();
  setAccessToken.mockReset();
});

describe("register", () => {
  it("returns the email to verify and stores no token", async () => {
    post.mockResolvedValue({ data: { verificationRequired: true, email: "ada@gmail.com" }, error: null });
    const result = await register(signUp);
    expect(post).toHaveBeenCalledWith("/auth/register", signUp);
    expect(result).toEqual({ success: true, message: null, email: "ada@gmail.com" });
    expect(setAccessToken).not.toHaveBeenCalled();
  });

  it("passes the server's wording through", async () => {
    post.mockResolvedValue({ data: {}, error: Object.assign(new Error("That username is not available"), { data: {} }) });
    const result = await register(signUp);
    expect(result).toMatchObject({ success: false, message: "That username is not available" });
  });
});

describe("verifyEmail", () => {
  it("signs in like login: keeps the access token in memory", async () => {
    post.mockResolvedValue({ data: { user, tokens: { accessToken: "acc" } }, error: null });
    const result = await verifyEmail({ email: "ada@gmail.com", code: "123456" });
    expect(post).toHaveBeenCalledWith("/auth/verify-email", { email: "ada@gmail.com", code: "123456" });
    expect(result.success).toBe(true);
    expect(result.user?.name).toBe("Ada Obi");
    expect(setAccessToken).toHaveBeenCalledWith("acc");
  });

  it("reports a wrong code without storing anything", async () => {
    post.mockResolvedValue({ data: {}, error: Object.assign(new Error("Invalid or expired code"), { data: {} }) });
    const result = await verifyEmail({ email: "ada@gmail.com", code: "000000" });
    expect(result).toMatchObject({ success: false, message: "Invalid or expired code" });
    expect(setAccessToken).not.toHaveBeenCalled();
  });
});

describe("resendVerification", () => {
  it("posts the email", async () => {
    post.mockResolvedValue({ data: { message: "sent" }, error: null });
    expect(await resendVerification("ada@gmail.com")).toEqual({ success: true, message: "sent" });
    expect(post).toHaveBeenCalledWith("/auth/resend-verification", { email: "ada@gmail.com" });
  });
});

describe("unverified accounts", () => {
  const notVerified = Object.assign(new Error("Verify your email to continue."), {
    status: 403,
    code: 403,
    data: { statusCode: 403, error: EMAIL_NOT_VERIFIED },
  });

  it("login carries the EMAIL_NOT_VERIFIED code", async () => {
    post.mockResolvedValue({ data: {}, error: notVerified });
    const result = await login({ email: "ada@gmail.com", password: "x" });
    expect(result).toMatchObject({ success: false, code: EMAIL_NOT_VERIFIED });
  });

  it("forgot-password carries it too", async () => {
    post.mockResolvedValue({ data: {}, error: notVerified });
    const result = await forgotPassword({ email: "ada@gmail.com" });
    expect(result.code).toBe(EMAIL_NOT_VERIFIED);
  });
});
