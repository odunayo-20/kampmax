"use client";

import { useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  useAccommodationBoostQuote,
  useAccommodationPerformance,
  useStartAccommodationBoost,
  useVerifyAccommodationBoost,
} from "@/hooks/use-accommodation";
import { describeHousingError } from "@/lib/accommodation-text";
import { safeCheckoutUrl } from "@/lib/agent-billing";
import {
  askRateText,
  barHeights,
  BOOST_REFERENCE_PREFIX,
  boostOutcomeText,
  boostPriceText,
  opensLine,
  PERFORMANCE_HINT,
  PROMOTE_NOTE,
  promotedUntilText,
  rentCompareText,
  trendText,
  type BoostView,
} from "@/lib/agent-growth";
import { formatNaira } from "@/lib/utils";
import { Pill, Section } from "./enquiry-parts";

const BAR_MAX = 56;

/**
 * How one live listing is doing: page opens over two weeks, saves, enquiries, how the rent compares with similar
 * places, plain tips, and the option to pay to have the listing shown first. The same sections as the mobile app's
 * ListingPerformance. Paystack sends the agent back here with ?reference=ACB-..., which is checked with the server.
 */
export function AgentListingPerformance({ listingId }: { listingId: string }) {
  const performance = useAccommodationPerformance(listingId);
  const quote = useAccommodationBoostQuote(listingId);
  const start = useStartAccommodationBoost();
  const verify = useVerifyAccommodationBoost();
  const [promoting, setPromoting] = useState(false);
  const [outcome, setOutcome] = useState<BoostView | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const sending = useRef(false);
  const returned = useRef(false);

  // Back from Paystack: the server is asked, never the address bar.
  useEffect(() => {
    if (returned.current) return;
    const reference = new URLSearchParams(window.location.search).get("reference");
    if (!reference?.startsWith(BOOST_REFERENCE_PREFIX)) return;
    returned.current = true;
    verify
      .mutateAsync(reference)
      .then(setOutcome)
      .catch((reason) => setProblem(describeHousingError(reason)));
    window.history.replaceState(null, "", `${window.location.pathname}?open=${encodeURIComponent(listingId)}`);
  }, [listingId, verify]);

  async function pay() {
    setProblem(null);
    // One checkout at a time: a second click while the first is starting would replace it.
    if (sending.current) return;
    sending.current = true;
    try {
      const begun = await start.mutateAsync(listingId);
      const url = begun.authorizationUrl ? safeCheckoutUrl(begun.authorizationUrl) : null;
      if (begun.authorizationUrl && !url) return setProblem("The payment page address was not safe to open, so nothing was opened. Please try again or contact support.");
      if (url) return window.location.assign(url);
      if (begun.boost.amount > 0) return setProblem("The payment page could not be started. You have not been charged. Please try again.");
      setOutcome(begun.boost);
      setPromoting(false);
    } catch (reason) {
      setProblem(describeHousingError(reason));
    } finally {
      sending.current = false;
    }
  }

  const p = performance.data;
  const q = quote.data;
  const heights = p ? barHeights(p.views.days, BAR_MAX) : [];
  const rent = p ? rentCompareText(p.rent, formatNaira) : null;

  return (
    <>
      <Section title="How it is doing" hint={PERFORMANCE_HINT}>
        {performance.isPending && <p className="text-sm text-kampmax-text-secondary">Loading…</p>}
        {performance.isError && (
          <p role="alert" className="text-sm text-red-700">
            The numbers could not be loaded.{" "}
            <button type="button" className="underline" onClick={() => void performance.refetch()}>
              Try again
            </button>
          </p>
        )}
        {p && (
          <div className="space-y-3">
            <div>
              <p className="text-3xl font-extrabold text-kampmax-text">{p.views.last7}</p>
              <p className="text-sm text-kampmax-text-secondary">
                {opensLine(p.views.last7)}. {trendText(p.views.last7, p.views.before7)}
              </p>
              <div aria-hidden className="mt-2 flex h-14 items-end gap-[3px]">
                {p.views.days.map((d, i) => (
                  <span key={d.day} className="flex-1 rounded-sm bg-primary-600" style={{ height: heights[i] }} />
                ))}
              </div>
              <p className="mt-1 text-xs text-kampmax-text-secondary">Last 14 days</p>
            </div>
            <dl className="grid grid-cols-3 gap-2">
              <Tile label="Saved" value={p.saves.total} note={`${p.saves.last7} this week`} />
              <Tile label="Enquiries" value={p.enquiries.total} note={`${p.enquiries.last14} in 14 days`} />
              <Tile label="Page opens" value={p.views.total} note="all time" />
            </dl>
            <p className="text-sm text-kampmax-text-secondary">{askRateText(p.askRate)}</p>
            {rent && <p className="text-sm text-kampmax-text">{rent}</p>}
            {p.tips.map((t) => (
              <p key={t.id} className="rounded-md bg-blue-50 p-3 text-sm text-kampmax-text">
                {t.text}
              </p>
            ))}
          </div>
        )}
      </Section>

      {outcome && (
        <p role="status" className="rounded-md bg-kampmax-muted/60 p-3 text-sm text-kampmax-text">
          {boostOutcomeText(outcome)}
        </p>
      )}
      {!promoting && problem && (
        <p role="alert" className="text-sm text-red-700">
          {problem}
        </p>
      )}

      {q && (q.enabled || !!q.endsAt) && (
        <Section title="Get seen first" hint={PROMOTE_NOTE}>
          {q.endsAt ? (
            <Pill label={promotedUntilText(q.endsAt)} tone="positive" />
          ) : (
            <>
              <p className="text-sm text-kampmax-text">{boostPriceText(q, formatNaira)}</p>
              {q.message && <p className="text-sm text-kampmax-text-secondary">{q.message}</p>}
              {!q.blocker && (
                <>
                  <p className="text-sm text-kampmax-text-secondary">
                    {q.placesLeft} {q.placesLeft === 1 ? "promoted place" : "promoted places"} left near this campus.
                  </p>
                  <button
                    type="button"
                    onClick={() => setPromoting(true)}
                    className="rounded-md border border-kampmax-border px-3 py-2 text-xs font-semibold text-kampmax-text hover:bg-kampmax-muted/60"
                  >
                    {q.price > 0 ? `Promote for ${formatNaira(q.price)}` : "Promote this listing"}
                  </button>
                </>
              )}
            </>
          )}
        </Section>
      )}

      {q && (
        <ConfirmDialog
          open={promoting}
          title="Promote this listing"
          body={PROMOTE_NOTE}
          confirmLabel={q.price > 0 ? `Pay ${formatNaira(q.price)}` : "Promote now"}
          pending={start.isPending}
          onConfirm={() => void pay()}
          onCancel={() => {
            setPromoting(false);
            setProblem(null);
          }}
        >
          <div className="mt-3 space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-md bg-blue-50 p-3">
              <span className="text-kampmax-text-secondary">Shown first in search</span>
              <span className="font-bold text-kampmax-blue">{boostPriceText(q, formatNaira)}</span>
            </div>
            {q.price > 0 && <p className="text-xs text-kampmax-text-secondary">You pay on Paystack&apos;s secure page. Kampmax never sees your card details.</p>}
            {problem && (
              <p role="alert" className="text-xs text-red-700">
                {problem}
              </p>
            )}
          </div>
        </ConfirmDialog>
      )}
    </>
  );
}

function Tile({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className="rounded-md bg-kampmax-muted/60 p-3">
      <dd className="text-xl font-extrabold text-kampmax-text">{value}</dd>
      <dt className="text-sm font-semibold text-kampmax-text-secondary">{label}</dt>
      <p className="text-xs text-kampmax-text-secondary">{note}</p>
    </div>
  );
}
