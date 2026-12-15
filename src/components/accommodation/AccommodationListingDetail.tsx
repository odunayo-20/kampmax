"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { BadgeCheck, MapPin, ShieldCheck } from "lucide-react";
import {
  useAccommodationListing,
  useCreateAccommodationEnquiry,
  useReportAccommodationListing,
  useSavedAccommodationListings,
  useSaveAccommodationListing,
  useUnsaveAccommodationListing,
} from "@/hooks/use-accommodation";
import { MapView } from "@/components/maps/MapView";
import { isMapConfigured } from "@/lib/maps/config";
import { useAuth } from "@/lib/auth-context";
import { FactChips } from "@/components/ui/FactChips";
import { amenityIcon, factIcon } from "./HousingIcons";
import { ListingGallery } from "./ListingGallery";
import { replyChips } from "@/services/accommodation-overview";
import { REPORT_REASON_LABELS, type ReportReason } from "@/types/accommodation";
import {
  ADDRESS_NOTE,
  availabilityText,
  chargeRows,
  CONTACT_CHOICES,
  contactProblem,
  describeHousingError,
  detailFacts,
  DETAIL_SAFETY_NOTE,
  areaMapLink,
  ENQUIRY_MAX,
  enquiryProblem,
  existingEnquiryId,
  LISTING_GONE,
  memberSinceText,
  photosOf,
  placeText,
  rentParts,
  REPORT_MAX,
  reportProblem,
  VERIFIED_LISTING_NOTE,
  type ContactMethod,
} from "@/lib/accommodation-text";

const REASONS = Object.keys(REPORT_REASON_LABELS) as ReportReason[];

export function AccommodationListingDetail({ id }: { id: string }) {
  const router = useRouter();
  const { status, user } = useAuth();
  const signedIn = status === "authenticated";
  const listing = useAccommodationListing(id);
  const saved = useSavedAccommodationListings();
  const save = useSaveAccommodationListing();
  const unsave = useUnsaveAccommodationListing();
  const createEnquiry = useCreateAccommodationEnquiry();
  const reportListing = useReportAccommodationListing();
  const [message, setMessage] = useState("");
  const [contactMethod, setContactMethod] = useState<ContactMethod>("IN_APP");
  const [enquiryError, setEnquiryError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason | "">("");
  const [reportDescription, setReportDescription] = useState("");
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSent, setReportSent] = useState(false);
  const signIn = `/login?returnTo=${encodeURIComponent(`/accommodation/${id}`)}`;

  if (listing.isPending) {
    return <main className="mx-auto max-w-6xl px-4 py-10"><div className="h-96 animate-pulse rounded-xl bg-kampmax-muted" /></main>;
  }
  if (listing.isError) {
    const gone = (listing.error as { status?: number }).status === 404;
    return (
      <main className="mx-auto max-w-6xl px-4 py-10">
        <div role="alert" className="rounded-lg border border-kampmax-border bg-white p-5 text-sm text-kampmax-text-secondary">
          {gone ? LISTING_GONE : "Couldn't load this place. Check your connection and try again."}
          {!gone && (
            <button type="button" onClick={() => void listing.refetch()} className="ml-2 font-semibold text-kampmax-blue hover:underline">
              Try again
            </button>
          )}
        </div>
        <Link href="/accommodation" className="mt-4 inline-block text-sm text-kampmax-blue underline">Back to search</Link>
      </main>
    );
  }

  const item = listing.data;
  const photos = photosOf(item.media);
  const isSaved = saved.data?.items.some((entry) => entry.available && entry.listing.id === id) ?? false;
  const savePending = save.isPending || unsave.isPending || saved.isPending;
  const saveFailed = save.isError || unsave.isError;
  const openEnquiryId = createEnquiry.isError ? existingEnquiryId((createEnquiry.error as { data?: unknown }).data) : null;
  const choice = CONTACT_CHOICES.find((c) => c.id === contactMethod);
  const confirmed = availabilityText(item.lastAvailabilityConfirmedAt);
  const price = rentParts(item);

  function submitEnquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = enquiryProblem(message) ?? contactProblem(contactMethod, user);
    setEnquiryError(problem);
    if (problem) return;
    createEnquiry.mutate(
      { listingId: id, input: { message: message.trim(), preferredContactMethod: contactMethod } },
      {
        // The enquiry is a conversation with the agent: go straight to it.
        onSuccess: (created) => router.push(`/accommodation/my-enquiries?open=${encodeURIComponent(created.id)}`),
        onError: (e) => setEnquiryError(describeHousingError(e)),
      }
    );
  }

  function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = reportProblem(reportReason, reportDescription, REASONS);
    setReportError(problem);
    if (problem || !reportReason) return;
    reportListing.mutate(
      { id, reason: reportReason, description: reportDescription.trim() || undefined },
      {
        onSuccess: () => {
          setReportSent(true);
          setReportOpen(false);
        },
        onError: (e) => setReportError(describeHousingError(e)),
      }
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 pb-28 sm:px-6 lg:px-8 lg:pb-8">
      <Link href="/accommodation" className="text-sm text-kampmax-blue hover:underline">← Back to accommodation</Link>
      <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,0.8fr)]">
        <div>
          <ListingGallery photos={photos} title={item.title} />
          <div className="mt-6">
            {item.category && <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-700">{item.category.name}</span>}
            <h1 className="mt-3 text-3xl font-extrabold text-kampmax-text">{item.title}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-kampmax-text-secondary">
              <MapPin className="h-4 w-4 shrink-0 text-neutral-500" aria-hidden />
              {placeText(item)}
              {item.campus ? ` · near ${item.campus.name}` : ""}
            </p>
            <p className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-primary-700">{price.amount}</span>
              {price.per && <span className="text-sm text-kampmax-text-secondary">{price.per}</span>}
            </p>
            {confirmed && (
              <p className="mt-3 inline-flex items-center gap-1 rounded-full bg-success-100 px-2.5 py-1 text-xs font-semibold text-success-700">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
                {confirmed}
              </p>
            )}
          </div>

          {item.verified && (
            <div className="mt-5 flex gap-3 rounded-lg bg-success-100 p-4">
              <ShieldCheck className="h-5 w-5 shrink-0 text-success-600" aria-hidden />
              <div>
                <p className="text-sm font-extrabold text-success-700">Verified listing</p>
                <p className="mt-0.5 text-xs leading-5 text-neutral-800">{VERIFIED_LISTING_NOTE}</p>
              </div>
            </div>
          )}

          <ul className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {detailFacts(item).map((fact) => {
              const Icon = factIcon(fact.kind);
              return (
                <li key={fact.kind} className="flex flex-col items-center gap-0.5 rounded-lg bg-primary-50 px-2 py-3 text-center">
                  <Icon className="h-5 w-5 text-primary-700" aria-hidden />
                  <span className="font-extrabold text-kampmax-text">{fact.value}</span>
                  <span className="text-[11px] text-kampmax-text-secondary">{fact.label}</span>
                </li>
              );
            })}
          </ul>

          {item.description && (
            <section className="mt-5 rounded-xl border border-kampmax-border bg-white p-5">
              <h2 className="font-bold text-kampmax-text">About this place</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-neutral-700">{item.description}</p>
            </section>
          )}

          {item.amenities.length > 0 && (
            <section className="mt-5 rounded-xl border border-kampmax-border bg-white p-5">
              <h2 className="font-bold text-kampmax-text">Facilities</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {item.amenities.map((amenity) => {
                  const Icon = amenityIcon(amenity.slug);
                  return (
                    <li key={amenity.slug} className="flex items-center gap-1.5 rounded-full border border-kampmax-border px-3 py-2 text-sm text-neutral-700">
                      <Icon className="h-4 w-4 text-primary-700" aria-hidden />
                      {amenity.name}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className="mt-5 rounded-xl border border-kampmax-border bg-white p-5">
            <h2 className="font-bold text-kampmax-text">Where</h2>
            {item.landmark && <Fact label="Landmark" value={item.landmark} />}
            {item.mapPoint && isMapConfigured() && (
              <MapView
                className="mt-3 h-56 w-full overflow-hidden rounded-xl border border-kampmax-border"
                ariaLabel="The area of this place"
                marker={item.mapPoint}
              />
            )}
            {item.mapPoint && !isMapConfigured() && areaMapLink(item.mapPoint) && (
              <a
                href={areaMapLink(item.mapPoint) as string}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block text-sm font-semibold text-kampmax-blue hover:underline"
              >
                See the area on a map
              </a>
            )}
            <p className="mt-2 text-xs text-kampmax-text-secondary">{ADDRESS_NOTE}</p>
          </section>

          <section className="mt-5 rounded-xl border border-kampmax-border bg-white p-5">
            <h2 className="font-bold text-kampmax-text">Share this place</h2>
            <p className="text-xs text-kampmax-text-secondary">Find a student on your campus to split the rent with.</p>
            <Link
              href={`/accommodation/roommates?listing=${item.id}`}
              className="mt-3 inline-block rounded-lg border border-kampmax-border px-3 py-2 text-sm font-semibold hover:bg-kampmax-muted/40"
            >
              Find a roommate for this place
            </Link>
          </section>

          <section className="mt-5 rounded-xl border border-kampmax-border bg-white p-5">
            <h2 className="font-bold text-kampmax-text">Cost up front</h2>
            <p className="text-xs text-kampmax-text-secondary">Everything you must pay before moving in.</p>
            <dl className="mt-3 space-y-2 text-sm">
              {chargeRows(item.charges).map((row) => (
                <div
                  key={row.label}
                  className={row.bold ? "flex justify-between border-t border-kampmax-border pt-3 font-bold text-primary-700" : "flex justify-between gap-4 text-kampmax-text-secondary"}
                >
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <aside className="space-y-4">
          <section id="enquire" className="scroll-mt-4 rounded-xl border border-kampmax-border bg-white p-5 shadow-sm">
            <p className="text-sm text-kampmax-text-secondary">Rent</p>
            <p className="mt-1 text-2xl font-extrabold text-primary-700">
              {price.amount} {price.per && <span className="text-sm font-normal text-kampmax-text-secondary">{price.per}</span>}
            </p>
            {signedIn ? (
              <>
                <button
                  type="button"
                  disabled={savePending}
                  onClick={() => (isSaved ? unsave.mutate(id) : save.mutate(id))}
                  className="mt-4 w-full rounded-lg border border-kampmax-border px-4 py-2 text-sm font-medium disabled:opacity-50"
                >
                  {savePending ? "Saving…" : isSaved ? "Remove from saved" : "Save listing"}
                </button>
                {saveFailed && <p role="alert" className="mt-2 text-xs text-error-600">{describeHousingError(save.error ?? unsave.error)}</p>}

                <div className="my-5 border-t border-kampmax-border" />
                <h2 className="font-semibold text-kampmax-text">Ask about this place</h2>
                <form className="mt-3 space-y-3" onSubmit={submitEnquiry}>
                  <label className="block text-xs font-medium text-kampmax-text-secondary">
                    Your message
                    <textarea
                      maxLength={ENQUIRY_MAX}
                      rows={4}
                      value={message}
                      onChange={(event) => {
                        setMessage(event.target.value);
                        setEnquiryError(null);
                      }}
                      className="mt-1 block w-full rounded-md border border-kampmax-border p-3 text-sm text-kampmax-text"
                      placeholder="Is it still available? When could I move in? Can I see it this week?"
                    />
                  </label>
                  <fieldset>
                    <legend className="text-xs font-medium text-kampmax-text-secondary">How should the agent reach you?</legend>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {CONTACT_CHOICES.map((c) => (
                        <label key={c.id} className="flex items-center gap-1.5 text-sm text-kampmax-text">
                          <input
                            type="radio"
                            name="contact-method"
                            checked={contactMethod === c.id}
                            onChange={() => {
                              setContactMethod(c.id);
                              setEnquiryError(null);
                            }}
                          />
                          {c.label}
                        </label>
                      ))}
                    </div>
                    {choice && <p className="mt-1 text-xs text-kampmax-text-secondary">{choice.consent}</p>}
                  </fieldset>
                  {enquiryError && <p role="alert" className="text-xs text-error-600">{enquiryError}</p>}
                  {openEnquiryId && (
                    <Link href={`/accommodation/my-enquiries?open=${encodeURIComponent(openEnquiryId)}`} className="block text-sm font-semibold text-kampmax-blue hover:underline">
                      Open my enquiry
                    </Link>
                  )}
                  <button
                    type="submit"
                    disabled={createEnquiry.isPending}
                    className="w-full rounded-lg bg-kampmax-blue px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {createEnquiry.isPending ? "Sending…" : "Send enquiry"}
                  </button>
                </form>
              </>
            ) : (
              <Link href={signIn} className="mt-4 block rounded-lg bg-kampmax-blue px-4 py-2.5 text-center text-sm font-semibold text-white">
                Sign in to save or enquire
              </Link>
            )}
          </section>

          <section className="rounded-xl border border-kampmax-border bg-white p-5">
            <div className="flex items-center gap-3">
              {item.agentProfile.photoUrl ? (
                <Image src={item.agentProfile.photoUrl} alt="" width={48} height={48} unoptimized className="h-12 w-12 rounded-full object-cover" />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-kampmax-muted font-semibold text-kampmax-text-secondary">
                  {item.agentProfile.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div>
                <h2 className="font-semibold text-kampmax-text">{item.agentProfile.name}</h2>
                <p className="flex items-center gap-1 text-xs text-success-700">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Verified accommodation agent
                </p>
              </div>
            </div>
            <FactChips facts={replyChips(item.agentProfile.reply)} tone="positive" className="mt-3" />
            <p className="mt-3 text-xs text-kampmax-text-secondary">
              {[
                item.agentProfile.agencyName,
                `${item.agentProfile.activeListings} ${item.agentProfile.activeListings === 1 ? "listing" : "listings"}`,
                memberSinceText(item.agentProfile.memberSince),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p className="mt-3 rounded-md bg-amber-50 p-3 text-xs leading-5 text-amber-900">{DETAIL_SAFETY_NOTE}</p>
            <div className="mt-4 border-t border-kampmax-border pt-3">
              {reportSent ? (
                <p className="text-xs text-success-700">Thanks. Your report was sent for review.</p>
              ) : !signedIn ? (
                <Link href={signIn} className="text-xs text-error-700 underline">Report this listing</Link>
              ) : reportOpen ? (
                <form onSubmit={submitReport} className="space-y-2">
                  <label className="block text-xs text-kampmax-text-secondary">
                    What is wrong?
                    <select
                      value={reportReason}
                      onChange={(event) => {
                        setReportReason(event.target.value as ReportReason);
                        setReportError(null);
                      }}
                      className="mt-1 block w-full rounded-md border border-kampmax-border bg-white px-2 py-2 text-sm text-kampmax-text"
                    >
                      <option value="">Choose a reason</option>
                      {REASONS.map((reason) => <option key={reason} value={reason}>{REPORT_REASON_LABELS[reason]}</option>)}
                    </select>
                  </label>
                  <textarea
                    maxLength={REPORT_MAX}
                    rows={2}
                    value={reportDescription}
                    onChange={(event) => {
                      setReportDescription(event.target.value);
                      setReportError(null);
                    }}
                    placeholder="Tell us what you saw (optional)"
                    className="block w-full rounded-md border border-kampmax-border p-2 text-sm"
                  />
                  {reportError && <p role="alert" className="text-xs text-error-600">{reportError}</p>}
                  <div className="flex gap-3">
                    <button type="submit" disabled={reportListing.isPending} className="text-xs font-semibold text-error-700 underline disabled:opacity-50">
                      {reportListing.isPending ? "Sending…" : "Send report"}
                    </button>
                    <button type="button" onClick={() => setReportOpen(false)} className="text-xs text-kampmax-text-secondary underline">Cancel</button>
                  </div>
                </form>
              ) : (
                <button type="button" onClick={() => setReportOpen(true)} className="text-xs text-error-700 underline">Report this listing</button>
              )}
            </div>
          </section>
        </aside>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-3 border-t border-kampmax-border bg-white px-4 py-3 lg:hidden">
        <p className="min-w-0 shrink">
          <span className="block text-lg font-extrabold text-primary-700">{price.amount}</span>
          {price.per && <span className="block text-xs text-kampmax-text-secondary">{price.per}</span>}
        </p>
        <a href="#enquire" className="flex-1 rounded-lg bg-kampmax-blue px-4 py-2.5 text-center text-sm font-semibold text-white">
          Ask about this place
        </a>
      </div>
    </main>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <dl className="mt-2 flex justify-between gap-4 text-sm">
      <dt className="text-kampmax-text-secondary">{label}</dt>
      <dd className="text-right text-kampmax-text">{value}</dd>
    </dl>
  );
}
