// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const session = vi.hoisted(() => ({
  login: vi.fn(),
  startMfaSetup: vi.fn(),
  completeMfa: vi.fn(),
  finishSignIn: vi.fn(async () => undefined),
}));
const nav = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock("@/lib/admin/admin-auth-context", () => ({ useAdminSession: () => session }));
vi.mock("@/services/admin", () => ({ adminAuthService: { getDemoCredentials: () => [] } }));
vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  useSearchParams: () => new URLSearchParams("returnTo=/admin/users"),
}));
vi.mock("next/link", () => ({ default: ({ children }: { children: React.ReactNode }) => <a>{children}</a> }));
vi.mock("@/components/events/QrImage", () => ({
  QrImage: ({ value }: { value: string }) => <div data-testid="qr">{value}</div>,
}));
vi.mock("@/components/ui/Logo", () => ({ Logo: () => null, LogoIcon: () => null }));

import { AdminLoginForm } from "../AdminLoginForm";

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const passwordField = () => document.getElementById("admin-password") as HTMLInputElement;

async function enterPassword() {
  fireEvent.change(screen.getByLabelText(/work email/i), { target: { value: "ada@kampmax.test" } });
  fireEvent.change(passwordField(), { target: { value: "pw-pw-pw-pw" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("AdminLoginForm two-factor flow", () => {
  it("first sign-in: shows the QR code and key, then the backup codes, and only then enters the console", async () => {
    session.login.mockResolvedValue({ success: true, challengeToken: "chal", enrolled: false });
    session.startMfaSetup.mockResolvedValue({
      success: true,
      secret: "ABCDEFGHIJKLMNOP",
      otpauthUrl: "otpauth://totp/Kampmax%20Admin:ada",
    });
    session.completeMfa.mockResolvedValue({ success: true, backupCodes: ["aaaaa-bbbbb", "ccccc-ddddd"] });

    render(<AdminLoginForm />);
    await enterPassword();

    expect(await screen.findByRole("heading", { name: "Set up two-factor sign-in" })).toBeTruthy();
    expect(screen.getByTestId("qr").textContent).toBe("otpauth://totp/Kampmax%20Admin:ada");
    expect(screen.getByText("ABCD EFGH IJKL MNOP")).toBeTruthy();
    expect(session.login).toHaveBeenCalledWith("ada@kampmax.test", "pw-pw-pw-pw");
    expect(session.startMfaSetup).toHaveBeenCalledWith("chal");

    fireEvent.change(screen.getByLabelText(/code from the app/i), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Turn on and sign in" }));

    expect(await screen.findByRole("heading", { name: "Save your backup codes" })).toBeTruthy();
    expect(session.completeMfa).toHaveBeenCalledWith("chal", "123456");
    expect(screen.getByText("aaaaa-bbbbb")).toBeTruthy();
    // The session is held until the codes are acknowledged.
    expect(nav.push).not.toHaveBeenCalled();
    const next = screen.getByRole("button", { name: "Continue to the console" }) as HTMLButtonElement;
    expect(next.disabled).toBe(true);

    fireEvent.click(screen.getByLabelText(/stored these codes/i));
    fireEvent.click(next);
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/admin/users"));
    expect(session.finishSignIn).toHaveBeenCalled();
  });

  it("later sign-in: asks for the code, accepts only six digits, and goes straight to the console", async () => {
    session.login.mockResolvedValue({ success: true, challengeToken: "chal", enrolled: true });
    session.completeMfa.mockResolvedValue({ success: true });

    render(<AdminLoginForm />);
    await enterPassword();

    expect(await screen.findByRole("heading", { name: "Two-factor verification" })).toBeTruthy();
    expect(session.startMfaSetup).not.toHaveBeenCalled();

    const input = screen.getByLabelText(/authenticator code/i) as HTMLInputElement;
    const submit = screen.getByRole("button", { name: "Verify and sign in" }) as HTMLButtonElement;
    fireEvent.change(input, { target: { value: "12ab34" } });
    expect(input.value).toBe("1234"); // letters are dropped
    expect(submit.disabled).toBe(true);

    fireEvent.change(input, { target: { value: "123456" } });
    expect(submit.disabled).toBe(false);
    fireEvent.click(submit);

    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/admin/users"));
    expect(session.completeMfa).toHaveBeenCalledWith("chal", "123456");
  });

  it("can switch to a backup code", async () => {
    session.login.mockResolvedValue({ success: true, challengeToken: "chal", enrolled: true });
    session.completeMfa.mockResolvedValue({ success: true });

    render(<AdminLoginForm />);
    await enterPassword();
    fireEvent.click(await screen.findByRole("button", { name: "Use a backup code" }));

    const input = screen.getByLabelText(/backup code/i) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "k3m9x-pq2ab" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify and sign in" }));
    await waitFor(() => expect(session.completeMfa).toHaveBeenCalledWith("chal", "k3m9x-pq2ab"));
  });

  it("a wrong code shows the message and stays on the code step", async () => {
    session.login.mockResolvedValue({ success: true, challengeToken: "chal", enrolled: true });
    session.completeMfa.mockResolvedValue({ success: false, code: "INVALID_CODE", message: "That code didn't work." });

    render(<AdminLoginForm />);
    await enterPassword();
    fireEvent.change(await screen.findByLabelText(/authenticator code/i), { target: { value: "000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify and sign in" }));

    expect((await screen.findByRole("alert")).textContent).toBe("That code didn't work.");
    expect(screen.getByRole("heading", { name: "Two-factor verification" })).toBeTruthy();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("an expired step 1 sends the operator back to the password with an explanation", async () => {
    session.login.mockResolvedValue({ success: true, challengeToken: "chal", enrolled: true });
    session.completeMfa.mockResolvedValue({ success: false, code: "CHALLENGE_EXPIRED", message: "That sign-in timed out. Enter your password again." });

    render(<AdminLoginForm />);
    await enterPassword();
    fireEvent.change(await screen.findByLabelText(/authenticator code/i), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify and sign in" }));

    expect(await screen.findByRole("heading", { name: "Operator sign in" })).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("timed out");
    expect(passwordField().value).toBe("");
  });

  it("a bad password never reaches the code step", async () => {
    session.login.mockResolvedValue({ success: false, code: "INVALID_CREDENTIALS", message: "Invalid email or password." });

    render(<AdminLoginForm />);
    await enterPassword();

    expect((await screen.findByRole("alert")).textContent).toBe("Invalid email or password.");
    expect(session.startMfaSetup).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Operator sign in" })).toBeTruthy();
  });
});
