// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({
  auth: { status: "authenticated" } as { status: string },
  searches: vi.fn(),
  setAlerts: { mutate: vi.fn(), isPending: false, error: null as Error | null },
  remove: { mutate: vi.fn(), isPending: false, error: null as Error | null },
}));

vi.mock("@/lib/auth-context", () => ({ useAuth: () => h.auth }));
vi.mock("@/hooks/use-accommodation", () => ({
  useSavedAccommodationSearches: () => h.searches(),
  useAccommodationCatalog: () => ({ data: { categories: [{ slug: "student-hostel", name: "Student Hostel" }], amenities: [{ slug: "security", name: "Security" }] } }),
  useSetAccommodationSearchAlerts: () => h.setAlerts,
  useDeleteAccommodationSearch: () => h.remove,
}));

import { SavedAccommodationSearches } from "../SavedAccommodationSearches";

afterEach(cleanup);

const saved = (over = {}) => ({
  id: "s1",
  name: "Hostels under 250k",
  filters: { category: "student-hostel", maxRent: 250000, amenities: ["security"] },
  alertsEnabled: true,
  createdAt: "2026-12-01T10:00:00Z",
  ...over,
});

describe("saved searches page", () => {
  beforeEach(() => {
    h.auth = { status: "authenticated" };
    h.setAlerts.mutate.mockReset();
    h.remove.mutate.mockReset();
    h.searches.mockReturnValue({ isPending: false, isError: false, data: [saved()], refetch: vi.fn() });
  });

  it("shows what each search looks for in words, and runs it from a link that carries the filters", () => {
    render(<SavedAccommodationSearches />);
    expect(screen.getByText("Student Hostel · Under ₦250k · Security")).toBeTruthy();
    const link = screen.getByRole("link", { name: /Hostels under 250k. Run this search/ });
    const f = new URL(link.getAttribute("href") ?? "", "http://x").searchParams.get("f");
    expect(JSON.parse(f ?? "{}")).toEqual(saved().filters);
  });

  it("turns alerts off and removes a search", () => {
    render(<SavedAccommodationSearches />);
    fireEvent.click(screen.getByRole("switch", { name: "Alerts for Hostels under 250k" }));
    expect(h.setAlerts.mutate).toHaveBeenCalledWith({ id: "s1", on: false });
    fireEvent.click(screen.getByRole("button", { name: "Remove Hostels under 250k" }));
    expect(h.remove.mutate).toHaveBeenCalledWith("s1");
  });

  it("explains how to start when there is nothing saved", () => {
    h.searches.mockReturnValue({ isPending: false, isError: false, data: [], refetch: vi.fn() });
    render(<SavedAccommodationSearches />);
    expect(screen.getByText("No saved searches")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Find a place" })).toBeTruthy();
  });

  it("asks a guest to sign in instead of loading anything", () => {
    h.auth = { status: "unauthenticated" };
    h.searches.mockReturnValue({ isPending: true, isError: false, data: undefined, refetch: vi.fn() });
    render(<SavedAccommodationSearches />);
    expect(screen.getByRole("link", { name: "Sign in" })).toBeTruthy();
  });
});
