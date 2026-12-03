// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const accept = vi.hoisted(() => vi.fn());
const query = vi.hoisted(() => ({ value: "token=" + "t".repeat(30) }));

vi.mock("@/services/admin/team.api", () => ({
  ROLE_LABELS: { ADMIN: "Admin", SUPER_ADMIN: "Super Admin", CAMPUS_ADMIN: "Campus Admin" },
  teamService: { accept },
}));
vi.mock("@/lib/admin/nav", () => ({
  useSearchParams: () => new URLSearchParams(query.value),
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));
vi.mock("@/components/ui/Logo", () => ({ Logo: () => null }));

import { AcceptInviteForm } from "../AcceptInviteForm";

beforeEach(() => {
  vi.clearAllMocks();
  query.value = "token=" + "t".repeat(30);
});
afterEach(cleanup);

const field = (label: RegExp) => screen.getByLabelText(label) as HTMLInputElement;
const fill = (password: string, confirm = password) => {
  fireEvent.change(field(/^new password/i), { target: { value: password } });
  fireEvent.change(field(/confirm password/i), { target: { value: confirm } });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
};

describe("AcceptInviteForm", () => {
  it("explains a link with no token instead of showing a form", () => {
    query.value = "";
    render(<AcceptInviteForm />);
    expect(screen.getByRole("heading", { name: "Invitation link incomplete" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Create account" })).toBeNull();
  });

  it("asks for a new password (creating the account), not the password of an existing one", () => {
    render(<AcceptInviteForm />);
    expect(screen.getByRole("heading", { name: "Set up your admin account" })).toBeTruthy();
    expect(field(/^new password/i).autocomplete).toBe("new-password");
  });

  it("refuses a weak password and a mismatch without calling the server", async () => {
    render(<AcceptInviteForm />);
    fill("weak");
    expect((await screen.findByText(/at least 8 characters/i)).textContent).toBeTruthy();

    fill("Str0ng!Passw0rd", "Str0ng!Different1");
    expect(await screen.findByText("The two passwords don't match.")).toBeTruthy();
    expect(accept).not.toHaveBeenCalled();
  });

  it("creates the account with the link token and the chosen password, then shows the sign-in email", async () => {
    accept.mockResolvedValue({ role: "ADMIN", email: "ada@example.com" });
    render(<AcceptInviteForm />);
    fill("Str0ng!Passw0rd");

    expect(await screen.findByRole("heading", { name: "Your Admin account is ready" })).toBeTruthy();
    expect(accept).toHaveBeenCalledWith({ token: "t".repeat(30), password: "Str0ng!Passw0rd" });
    expect(screen.getByText("ada@example.com")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Go to sign-in" })).toBeTruthy();
  });

  it("shows the server's reason when the link is no longer valid", async () => {
    accept.mockRejectedValue(new Error("This invitation is not valid. It may have expired or been cancelled."));
    render(<AcceptInviteForm />);
    fill("Str0ng!Passw0rd");
    await waitFor(() => expect(screen.getByText(/may have expired or been cancelled/)).toBeTruthy());
    expect(screen.queryByRole("heading", { name: /account is ready/ })).toBeNull();
  });
});
