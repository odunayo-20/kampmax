// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({
  f: null as string | null,
  auth: { status: "authenticated" } as { status: string },
  listings: vi.fn(),
  queries: [] as object[],
  saveSearch: { mutate: vi.fn(), isPending: false, isError: false, error: null },
  push: vi.fn(),
  pins: { data: { items: [{ id: "l1", title: "Bright room", rentAmount: 200000, paymentFrequency: "ANNUALLY", verified: true, latitude: 6.5, longitude: 3.4 }], total: 1, mapped: 1 }, isError: false, refetch: vi.fn() } as object,
  mapOn: [] as boolean[],
}));
vi.mock("@/components/maps/MapView", () => ({
  MapView: (p: { points?: { id: string }[]; onPointSelect?: (id: string) => void }) => (
    <button type="button" onClick={() => p.onPointSelect?.("l1")}>map with {p.points?.length} pins</button>
  ),
}));
vi.mock("@/lib/maps/config", () => ({ isMapConfigured: () => true }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: h.push }),
  useSearchParams: () => ({ get: (key: string) => (key === "f" ? h.f : null) }),
}));
vi.mock("@/lib/auth-context", () => ({ useAuth: () => h.auth }));
vi.mock("@/lib/app-context", () => ({ useApp: () => ({ selectedCampus: { id: "c1", name: "University of Lagos", abbreviation: "UNILAG" } }) }));
vi.mock("@/hooks/use-accommodation", () => ({
  useAccommodationCatalog: () => ({
    data: { categories: [{ id: "1", slug: "student-hostel", name: "Student Hostel" }], amenities: [{ id: "a", slug: "security", name: "Security" }] },
  }),
  useAccommodationListings: (query: object) => {
    h.queries.push(query);
    return h.listings();
  },
  useAccommodationMapPins: (_query: object, enabled: boolean) => {
    h.mapOn.push(enabled);
    return h.pins;
  },
  useSavedAccommodationListings: () => ({ data: { items: [] } }),
  useSaveAccommodationListing: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
  useUnsaveAccommodationListing: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
  useSaveAccommodationSearch: () => h.saveSearch,
}));

import { AccommodationBrowser } from "../AccommodationBrowser";

afterEach(cleanup);

const listing = {
  id: "l1", title: "Bright room", category: { name: "Student Hostel", slug: "student-hostel" }, neighbourhood: "Akoka", city: "Yaba", state: "Lagos",
  campus: null, rentAmount: 200000, currency: "NGN", paymentFrequency: "ANNUALLY", totalUpfrontCost: 250000, bedrooms: 1, bathrooms: 1,
  furnishingStatus: "FURNISHED", coverImage: null, distanceKm: null, agent: { id: "a1", name: "Obi Homes", verified: true }, verified: false, lastAvailabilityConfirmedAt: null,
};
const last = () => h.queries[h.queries.length - 1] as Record<string, unknown>;

describe("accommodation search page", () => {
  beforeEach(() => {
    h.f = null;
    h.queries.length = 0;
    h.push.mockReset();
    h.saveSearch.mutate.mockReset();
    h.listings.mockReturnValue({ isPending: false, isError: false, data: { items: [listing], meta: { total: 1, page: 1, totalPages: 1 } }, refetch: vi.fn() });
  });

  it("starts empty, with nothing to save yet", () => {
    render(<AccommodationBrowser />);
    expect(last()).toMatchObject({ sort: "newest", page: 1 });
    expect(last().maxRent).toBeUndefined();
    expect(screen.queryByRole("button", { name: /Save this search/ })).toBeNull();
  });

  it("applies a saved search from the link", () => {
    h.f = JSON.stringify({ maxRent: 250000, bedrooms: 2, amenities: ["security"], verifiedOnly: true });
    render(<AccommodationBrowser />);
    expect(last()).toMatchObject({ maxRent: 250000, bedrooms: 2, amenities: ["security"], verifiedOnly: true });
    expect(screen.getByRole("button", { name: "Filters, 4 on" })).toBeTruthy();
  });

  it("filters by facility and verified listings from the Filters panel", () => {
    render(<AccommodationBrowser />);
    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Security" }));
    fireEvent.click(screen.getByRole("radio", { name: "Verified only" }));
    fireEvent.click(screen.getByRole("radio", { name: "Under ₦250k" }));
    expect(last()).toMatchObject({ amenities: ["security"], verifiedOnly: true, maxRent: 250000 });
  });

  it("saves the search the person made, named from its filters", () => {
    render(<AccommodationBrowser />);
    fireEvent.click(screen.getByRole("radio", { name: "Student Hostel" }));
    fireEvent.click(screen.getByRole("button", { name: /Save this search and get alerts/ }));
    expect(h.saveSearch.mutate).toHaveBeenCalledTimes(1);
    const [vars] = h.saveSearch.mutate.mock.calls[0];
    expect(vars.name).toBe("Student Hostel");
    expect(vars.input).toMatchObject({ category: "student-hostel" });
  });

  it("sends a guest to sign in before saving a search", () => {
    h.auth = { status: "unauthenticated" };
    render(<AccommodationBrowser />);
    fireEvent.click(screen.getByRole("radio", { name: "Student Hostel" }));
    fireEvent.click(screen.getByRole("button", { name: /Save this search and get alerts/ }));
    expect(h.push).toHaveBeenCalledWith(expect.stringContaining("/login?returnTo="));
    expect(h.saveSearch.mutate).not.toHaveBeenCalled();
    h.auth = { status: "authenticated" };
  });

  it("asks for the walking distance only once Near campus is on", () => {
    render(<AccommodationBrowser />);
    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    expect(screen.queryByRole("radio", { name: "10 min walk" })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Near UNILAG" }));
    fireEvent.click(screen.getByRole("radio", { name: "10 min walk" }));
    expect(last()).toMatchObject({ campusId: "c1", radiusKm: 0.8 });
  });

  it("shows the map with a preview of the chosen pin, and fetches pins only in map view", () => {
    render(<AccommodationBrowser />);
    expect(h.mapOn[h.mapOn.length - 1]).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Map" }));
    expect(h.mapOn[h.mapOn.length - 1]).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "map with 1 pins" }));
    expect(screen.getByRole("link", { name: /Bright room/ }).getAttribute("href")).toBe("/accommodation/l1");
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    expect(screen.queryByRole("button", { name: /map with/ })).toBeNull();
  });
});
