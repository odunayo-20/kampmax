"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bell, BellPlus, List, Map as MapIcon, SlidersHorizontal } from "lucide-react";
import { MapView } from "@/components/maps/MapView";
import { isMapConfigured } from "@/lib/maps/config";
import { AccommodationListingCard } from "@/components/accommodation/AccommodationListingCard";
import { ChipGroup, MultiChipGroup } from "@/components/accommodation/FilterChips";
import {
  useAccommodationCatalog,
  useAccommodationListings,
  useAccommodationMapPins,
  useSaveAccommodationListing,
  useSaveAccommodationSearch,
  useSavedAccommodationListings,
  useUnsaveAccommodationListing,
} from "@/hooks/use-accommodation";
import { useAuth } from "@/lib/auth-context";
import { useApp } from "@/lib/app-context";
import {
  activeFilterCount,
  BEDROOM_FILTERS,
  defaultSearchName,
  DISTANCE_FILTERS,
  describeHousingError,
  describeSearch,
  HOUSING_EMPTY,
  HOUSING_LOAD_ERROR,
  HOUSING_SAFETY_NOTE,
  inputFromLinkParam,
  mapCoverageNote,
  rentParts,
  RENT_FILTERS,
  type SearchInput,
  type SearchSort,
} from "@/lib/accommodation-text";
import { cn } from "@/lib/utils";
import type { AccommodationSearchQuery } from "@/services/accommodation";

const PAGE_SIZE = 12;
const SORTS: { id: SearchSort; label: string }[] = [
  { id: "newest", label: "Newest" },
  { id: "price_asc", label: "Rent: low to high" },
  { id: "price_desc", label: "Rent: high to low" },
];

/** Find a place to live. The app's search screen has the same pieces in the same order. */
export function AccommodationBrowser() {
  const params = useSearchParams();
  // A saved search opens this page with its filters in `f`; anything unreadable just opens an empty search.
  const [start] = useState(() => inputFromLinkParam(params.get("f")));
  const { selectedCampus } = useApp();
  const [text, setText] = useState(start.text ?? "");
  const [category, setCategory] = useState(start.category ?? "");
  const [maxRent, setMaxRent] = useState(start.maxRent ?? "");
  const [bedrooms, setBedrooms] = useState(start.bedrooms ?? "");
  const [amenities, setAmenities] = useState<string[]>(start.amenities ?? []);
  const [nearCampus, setNearCampus] = useState(Boolean(start.campusId) && start.campusId === selectedCampus.id);
  const [radiusKm, setRadiusKm] = useState(start.radiusKm ?? "");
  const [verifiedOnly, setVerifiedOnly] = useState(start.verifiedOnly ?? false);
  const [view, setView] = useState<"list" | "map">("list");
  const [pinId, setPinId] = useState<string | null>(null);
  const [sort, setSort] = useState<SearchSort>("newest");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [savedAs, setSavedAs] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const catalog = useAccommodationCatalog();
  const campusId = nearCampus && selectedCampus.id ? selectedCampus.id : undefined;
  const current: SearchInput = { text: text.trim(), category, maxRent, bedrooms, amenities, campusId, radiusKm: campusId ? radiusKm : "", verifiedOnly, sort };
  const query: AccommodationSearchQuery = {
    ...(current.text ? { q: current.text } : {}),
    ...(category ? { category } : {}),
    ...(maxRent ? { maxRent: Number(maxRent) } : {}),
    ...(bedrooms ? { bedrooms: Number(bedrooms) } : {}),
    ...(amenities.length ? { amenities } : {}),
    ...(campusId ? { campusId } : {}),
    ...(campusId && radiusKm ? { radiusKm: Number(radiusKm) } : {}),
    ...(verifiedOnly ? { verifiedOnly: true } : {}),
    sort,
    page,
    limit: PAGE_SIZE,
  };
  const listings = useAccommodationListings(query);
  const mapOn = view === "map" && isMapConfigured();
  const pins = useAccommodationMapPins(query, mapOn);
  const pin = pins.data?.items.find((item) => item.id === pinId);
  const router = useRouter();
  const { status } = useAuth();
  const signedIn = status === "authenticated";
  // The saved list's first page, as on the listing page.
  const saved = useSavedAccommodationListings();
  const save = useSaveAccommodationListing();
  const unsave = useUnsaveAccommodationListing();
  const saveSearch = useSaveAccommodationSearch();
  const savedIds = new Set((saved.data?.items ?? []).flatMap((entry) => (entry.available ? [entry.listing.id] : [])));
  const filterCount = activeFilterCount(current);
  const filtered = Boolean(current.text || category || filterCount);
  // A search is worth saving once it has something in it; the server refuses an empty one.
  const canSave = Boolean(current.text || category || activeFilterCount({ ...current, sort: "newest" }));
  const summary = describeSearch(current, {
    categories: catalog.data?.categories,
    amenities: catalog.data?.amenities,
    campusName: selectedCampus.abbreviation || selectedCampus.name,
  });

  function toggleSave(id: string) {
    if (!signedIn) {
      router.push(`/login?returnTo=${encodeURIComponent("/accommodation")}`);
      return;
    }
    if (savedIds.has(id)) unsave.mutate(id);
    else save.mutate(id);
  }

  function saveThisSearch() {
    if (!signedIn) {
      router.push(`/login?returnTo=${encodeURIComponent("/accommodation")}`);
      return;
    }
    const name = defaultSearchName(summary);
    saveSearch.mutate({ name, input: current }, { onSuccess: () => setSavedAs(name) });
  }

  function clearFilters() {
    setText("");
    setCategory("");
    setMaxRent("");
    setBedrooms("");
    setAmenities([]);
    setNearCampus(false);
    setRadiusKm("");
    setVerifiedOnly(false);
    setSort("newest");
    setPage(1);
  }

  /** Changing any filter starts again from the first page. */
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(1);
      setSavedAs(null);
    };

  const link = "rounded-lg border border-kampmax-border bg-white px-3 py-2 text-sm hover:bg-kampmax-muted/40";

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-kampmax-text">Find a place to live</h1>
          <p className="mt-2 max-w-2xl text-sm text-kampmax-text-secondary">{HOUSING_SAFETY_NOTE}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className={link} href="/accommodation/saved">Saved</Link>
          <Link className={link} href="/accommodation/roommates">Find a roommate</Link>
          <Link className={cn(link, "inline-flex items-center gap-1.5")} href="/accommodation/saved-searches">
            <Bell className="h-4 w-4" aria-hidden />
            Alerts
          </Link>
          <Link className={link} href="/accommodation/my-enquiries">My enquiries</Link>
          <Link className="rounded-lg bg-kampmax-blue px-3 py-2 text-sm font-semibold text-white hover:opacity-90" href="/onboarding/agent">
            List a property
          </Link>
        </div>
      </div>

      <section aria-label="Search accommodation" className="mb-6 space-y-3 rounded-xl border border-kampmax-border bg-white p-4">
        <input
          type="search"
          aria-label="Search by title, area or city"
          className="block w-full rounded-lg border border-kampmax-border px-3 py-2.5 text-sm text-kampmax-text"
          value={text}
          onChange={(event) => change(setText)(event.target.value)}
          placeholder="Search by title, area or city"
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-expanded={filtersOpen}
            aria-label={filterCount ? `Filters, ${filterCount} on` : "Filters"}
            onClick={() => setFiltersOpen((open) => !open)}
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold",
              filterCount ? "border-kampmax-blue bg-kampmax-blue text-white" : "border-neutral-300 bg-white text-neutral-700"
            )}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden />
            {filterCount ? `Filters · ${filterCount}` : "Filters"}
          </button>
          <ChipGroup
            label="Property type"
            options={[{ id: "", label: "All types" }, ...(catalog.data?.categories ?? []).map((c) => ({ id: c.slug, label: c.name }))]}
            value={category}
            onChange={change(setCategory)}
          />
        </div>

        {filtersOpen && (
          <div className="space-y-4 border-t border-kampmax-border pt-4">
            {selectedCampus.id && (
              <FilterBlock label="Where">
                <ChipGroup
                  label="Where"
                  options={[
                    { id: "all", label: "Everywhere" },
                    { id: "near", label: `Near ${selectedCampus.abbreviation || selectedCampus.name}` },
                  ]}
                  value={nearCampus ? "near" : "all"}
                  onChange={(v) => change(setNearCampus)(v === "near")}
                />
                {nearCampus && (
                  <div className="mt-2">
                    <ChipGroup label="How far from campus" options={DISTANCE_FILTERS} value={radiusKm} onChange={change(setRadiusKm)} />
                  </div>
                )}
              </FilterBlock>
            )}
            <FilterBlock label="Rent">
              <ChipGroup label="Rent" options={RENT_FILTERS} value={maxRent} onChange={change(setMaxRent)} />
            </FilterBlock>
            <FilterBlock label="Bedrooms">
              <ChipGroup label="Bedrooms" options={BEDROOM_FILTERS} value={bedrooms} onChange={change(setBedrooms)} />
            </FilterBlock>
            {(catalog.data?.amenities ?? []).length > 0 && (
              <FilterBlock label="Facilities" hint="A place must have all you choose.">
                <MultiChipGroup
                  label="Facilities"
                  options={(catalog.data?.amenities ?? []).map((a) => ({ id: a.slug, label: a.name }))}
                  value={amenities}
                  onChange={change(setAmenities)}
                />
              </FilterBlock>
            )}
            <FilterBlock label="Listings" hint="Verified means the Kampmax team checked the place is real.">
              <ChipGroup
                label="Listings"
                options={[
                  { id: "all", label: "All listings" },
                  { id: "verified", label: "Verified only" },
                ]}
                value={verifiedOnly ? "verified" : "all"}
                onChange={(v) => change(setVerifiedOnly)(v === "verified")}
              />
            </FilterBlock>
            <FilterBlock label="Sort by">
              <ChipGroup label="Sort by" options={SORTS} value={sort} onChange={change(setSort)} />
            </FilterBlock>
            {filtered && (
              <button type="button" onClick={clearFilters} className="text-sm font-semibold text-kampmax-blue hover:underline">
                Clear filters
              </button>
            )}
          </div>
        )}
      </section>

      {listings.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="h-72 animate-pulse rounded-xl bg-kampmax-muted" />
          ))}
        </div>
      ) : listings.isError ? (
        <section role="alert" className="rounded-xl border border-kampmax-border bg-white p-6 text-center text-sm">
          <p className="font-semibold text-kampmax-text">{HOUSING_LOAD_ERROR.title}</p>
          <p className="mt-1 text-kampmax-text-secondary">{HOUSING_LOAD_ERROR.text}</p>
          <button type="button" className="mt-3 font-semibold text-kampmax-blue hover:underline" onClick={() => void listings.refetch()}>
            Try again
          </button>
        </section>
      ) : listings.data.items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-kampmax-border bg-white p-10 text-center">
          <h2 className="font-semibold text-kampmax-text">{HOUSING_EMPTY.title}</h2>
          <p className="mt-2 text-sm text-kampmax-text-secondary">{HOUSING_EMPTY.text}</p>
          {filtered && (
            <button type="button" onClick={clearFilters} className="mt-4 rounded-lg border border-kampmax-border px-4 py-2 text-sm font-semibold hover:bg-kampmax-muted/40">
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-kampmax-text-secondary" aria-live="polite">
              {listings.data.meta.total} {listings.data.meta.total === 1 ? "place" : "places"}
            </p>
            <div role="group" aria-label="View" className="inline-flex overflow-hidden rounded-full border border-neutral-300 text-sm font-semibold">
              {([
                ["list", "List", List],
                ["map", "Map", MapIcon],
              ] as const).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={view === id}
                  onClick={() => setView(id)}
                  className={cn("inline-flex min-h-9 items-center gap-1.5 px-3.5", view === id ? "bg-kampmax-blue text-white" : "bg-white text-neutral-700")}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {label}
                </button>
              ))}
            </div>
            {canSave && !savedAs && (
              <button
                type="button"
                onClick={saveThisSearch}
                disabled={saveSearch.isPending}
                aria-label="Save this search and get alerts"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-primary-50 px-3.5 text-sm font-bold text-primary-700 disabled:opacity-60"
              >
                <BellPlus className="h-4 w-4" aria-hidden />
                {saveSearch.isPending ? "Saving..." : "Alert me"}
              </button>
            )}
          </div>
          {savedAs && (
            <p className="mb-3 text-sm font-semibold text-success-700">
              Saved. We will tell you when new places match.{" "}
              <Link href="/accommodation/saved-searches" className="underline">Manage your alerts</Link>
            </p>
          )}
          {saveSearch.isError && !savedAs && (
            <p role="alert" className="mb-3 text-sm text-error-600">{describeHousingError(saveSearch.error)}</p>
          )}
          {(save.isError || unsave.isError) && (
            <p role="alert" className="mb-3 text-sm text-error-600">
              Couldn&apos;t update your saved homes. Check your connection and try again.
            </p>
          )}
          {view === "map" ? (
            <section aria-label="Places on a map" className="space-y-3">
              {!isMapConfigured() ? (
                <p className="rounded-xl border border-kampmax-border bg-white p-6 text-center text-sm text-kampmax-text-secondary">
                  The map is not available right now. Use the list instead.
                </p>
              ) : pins.isError ? (
                <p role="alert" className="rounded-xl border border-kampmax-border bg-white p-6 text-center text-sm text-kampmax-text-secondary">
                  {HOUSING_LOAD_ERROR.title}{" "}
                  <button type="button" className="font-semibold text-kampmax-blue hover:underline" onClick={() => void pins.refetch()}>
                    Try again
                  </button>
                </p>
              ) : (
                <>
                  <MapView
                    className="h-[28rem] w-full overflow-hidden rounded-xl border border-kampmax-border"
                    ariaLabel="Places to rent"
                    points={(pins.data?.items ?? []).map((item) => ({ id: item.id, latitude: item.latitude, longitude: item.longitude }))}
                    selectedPointId={pinId}
                    onPointSelect={setPinId}
                    fitKey={JSON.stringify(query)}
                  />
                  {pin && (
                    <Link
                      href={`/accommodation/${pin.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-kampmax-border bg-white p-4 hover:bg-kampmax-muted/40"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-kampmax-text">{pin.title}</span>
                        {pin.verified && <span className="text-xs font-semibold text-success-700">Verified listing</span>}
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block font-bold text-kampmax-text">{rentParts(pin).amount}</span>
                        <span className="text-xs text-kampmax-text-secondary">{rentParts(pin).per}</span>
                      </span>
                    </Link>
                  )}
                  {pins.data && mapCoverageNote({ ...pins.data, shown: pins.data.items.length }) && (
                    <p className="text-xs text-kampmax-text-secondary">{mapCoverageNote({ ...pins.data, shown: pins.data.items.length })}</p>
                  )}
                </>
              )}
            </section>
          ) : (
          <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {listings.data.items.map((listing) => (
              <AccommodationListingCard
                key={listing.id}
                listing={listing}
                saved={savedIds.has(listing.id)}
                saving={(save.isPending && save.variables === listing.id) || (unsave.isPending && unsave.variables === listing.id)}
                onToggleSave={() => toggleSave(listing.id)}
              />
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              className="rounded-lg border border-kampmax-border px-4 py-2 text-sm disabled:opacity-50"
            >
              Previous
            </button>
            <span className="text-sm text-kampmax-text-secondary">
              Page {listings.data.meta.page} of {Math.max(1, listings.data.meta.totalPages)}
            </span>
            <button
              type="button"
              disabled={page >= listings.data.meta.totalPages}
              onClick={() => setPage((value) => value + 1)}
              className="rounded-lg border border-kampmax-border px-4 py-2 text-sm disabled:opacity-50"
            >
              Next
            </button>
          </div>
          </>
          )}
        </>
      )}
    </main>
  );
}

function FilterBlock({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm font-medium text-neutral-700">{label}</p>
      {hint && <p className="text-xs text-kampmax-text-secondary">{hint}</p>}
      <div className="mt-2">{children}</div>
    </div>
  );
}
