// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const auth = vi.hoisted(() => ({ status: "authenticated", user: { id: "u1" } as { id: string } | null }));
const feed = vi.hoisted(() => ({ data: undefined as unknown }));
const markRead = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth-context", () => ({ useAuth: () => auth }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => feed,
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useMutation: () => ({ mutate: markRead, isPending: false }),
}));
vi.mock("@/services/notification-feed", () => ({ markNotificationReadLive: vi.fn() }));
vi.mock("@/services/occasion-card", () => ({ fetchOccasionCandidates: vi.fn() }));

import { OccasionCard } from "../OccasionCard";

const fresh = (kind: string, readAt: string | null = null) => ({
  id: `n-${kind}`,
  title: "Happy birthday, Ada",
  body: "Enjoy your day.",
  data: { kind },
  readAt,
  createdAt: new Date().toISOString(),
});

afterEach(() => {
  cleanup();
  auth.status = "authenticated";
  auth.user = { id: "u1" };
  feed.data = undefined;
  markRead.mockClear();
});

describe("OccasionCard", () => {
  it("shows the latest birthday message and marks it read on dismiss", () => {
    feed.data = [fresh("birthday")];
    render(<OccasionCard />);
    expect(screen.getByText("Happy birthday, Ada")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(markRead).toHaveBeenCalledWith("n-birthday");
  });

  it("shows nothing when there is no occasion message, it was read, or the person is signed out", () => {
    feed.data = [];
    const { container, rerender } = render(<OccasionCard />);
    expect(container.innerHTML).toBe("");

    feed.data = [fresh("birthday", new Date().toISOString())];
    rerender(<OccasionCard />);
    expect(container.innerHTML).toBe("");

    feed.data = [fresh("birthday")];
    auth.status = "unauthenticated";
    auth.user = null;
    rerender(<OccasionCard />);
    expect(container.innerHTML).toBe("");
  });
});
