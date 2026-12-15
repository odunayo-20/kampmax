"use client";

import Link from "next/link";
import { Bell, Trash2 } from "lucide-react";
import {
  useAccommodationCatalog,
  useDeleteAccommodationSearch,
  useSavedAccommodationSearches,
  useSetAccommodationSearchAlerts,
} from "@/hooks/use-accommodation";
import { useAuth } from "@/lib/auth-context";
import { describeHousingError, describeSearch, inputFromSavedFilters, type SavedSearch } from "@/lib/accommodation-text";

/** The searches a student saved. With alerts on, Kampmax tells them when a new place matches. The app has the same screen. */
export function SavedAccommodationSearches() {
  const { status } = useAuth();
  const searches = useSavedAccommodationSearches();
  const catalog = useAccommodationCatalog();
  const setAlerts = useSetAccommodationSearchAlerts();
  const remove = useDeleteAccommodationSearch();
  const failure = setAlerts.error ?? remove.error;
  const summary = (s: SavedSearch) =>
    describeSearch(inputFromSavedFilters(s.filters), { categories: catalog.data?.categories, amenities: catalog.data?.amenities }) || "Everything";

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link href="/accommodation" className="text-sm text-kampmax-blue hover:underline">← Find a place to live</Link>
      <h1 className="mt-3 text-3xl font-bold text-kampmax-text">Saved searches</h1>

      {status !== "authenticated" ? (
        <p className="mt-6 text-sm text-kampmax-text-secondary">
          <Link href={`/login?returnTo=${encodeURIComponent("/accommodation/saved-searches")}`} className="font-semibold text-kampmax-blue underline">Sign in</Link> to see your saved searches.
        </p>
      ) : searches.isPending ? (
        <div className="mt-6 space-y-3">
          {[0, 1].map((i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-kampmax-muted" />)}
        </div>
      ) : searches.isError ? (
        <p role="alert" className="mt-6 rounded-lg border border-kampmax-border bg-white p-5 text-sm text-kampmax-text-secondary">
          Couldn&apos;t load your saved searches. Check your connection and try again.{" "}
          <button type="button" onClick={() => void searches.refetch()} className="font-semibold text-kampmax-blue hover:underline">Try again</button>
        </p>
      ) : searches.data.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-kampmax-border bg-white p-10 text-center">
          <Bell className="mx-auto h-8 w-8 text-neutral-400" aria-hidden />
          <p className="mt-3 font-semibold text-kampmax-text">No saved searches</p>
          <p className="mt-1 text-sm text-kampmax-text-secondary">Search for a place, then choose Alert me. We will tell you when a new place matches.</p>
          <Link href="/accommodation" className="mt-4 inline-block rounded-lg bg-kampmax-blue px-4 py-2 text-sm font-semibold text-white">Find a place</Link>
        </div>
      ) : (
        <>
          <p className="mt-2 text-sm text-kampmax-text-secondary">Turn alerts on and we tell you when a new place matches. We check about once an hour.</p>
          <ul className="mt-5 space-y-3">
            {searches.data.map((s) => (
              <li key={s.id} className="rounded-xl border border-kampmax-border bg-white p-4">
                <Link href={`/accommodation?f=${encodeURIComponent(JSON.stringify(s.filters))}`} aria-label={`${s.name}. Run this search`} className="block">
                  <p className="font-bold text-kampmax-text">{s.name}</p>
                  <p className="mt-0.5 text-sm text-kampmax-text-secondary">{summary(s)}</p>
                </Link>
                <div className="mt-3 flex items-center gap-4 border-t border-kampmax-border pt-3">
                  <label className="flex flex-1 items-center gap-2 text-sm font-semibold text-neutral-700">
                    <input
                      type="checkbox"
                      role="switch"
                      checked={s.alertsEnabled}
                      disabled={setAlerts.isPending}
                      aria-label={`Alerts for ${s.name}`}
                      onChange={(event) => setAlerts.mutate({ id: s.id, on: event.target.checked })}
                    />
                    Alerts
                  </label>
                  <button
                    type="button"
                    aria-label={`Remove ${s.name}`}
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(s.id)}
                    className="text-error-600 disabled:opacity-50"
                  >
                    <Trash2 className="h-5 w-5" aria-hidden />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {failure && <p role="alert" className="mt-3 text-sm text-error-600">{describeHousingError(failure)}</p>}
    </main>
  );
}
