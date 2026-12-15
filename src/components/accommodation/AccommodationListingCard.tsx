import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, Heart, MapPin, ShieldCheck } from "lucide-react";
import type { PublicAccommodationListing } from "@/types/accommodation";
import { cn } from "@/lib/utils";
import { PROMOTED_LABEL } from "@/lib/agent-growth";
import { cardFacts, distanceLine, freshnessText, placeText, rentParts } from "@/lib/accommodation-text";
import { factIcon } from "./HousingIcons";

/**
 * One place to live: photo, price, area and the facts that decide whether to look closer. Clicking opens it.
 * With `onToggleSave` the card also carries a heart. The app's ListingCard draws the same card: change one, change the other.
 */
export function AccommodationListingCard({
  listing,
  saved = false,
  saving = false,
  onToggleSave,
}: {
  listing: PublicAccommodationListing;
  saved?: boolean;
  saving?: boolean;
  onToggleSave?: () => void;
}) {
  const price = rentParts(listing);
  const place = [distanceLine(listing.distanceKm), placeText(listing)].filter(Boolean).join(" · ");

  return (
    <article className="relative overflow-hidden rounded-xl border border-kampmax-border bg-white shadow-sm transition-shadow hover:shadow-md">
      <Link
        href={`/accommodation/${listing.id}`}
        className="block focus-visible:outline focus-visible:outline-2 focus-visible:outline-kampmax-blue"
      >
        <div className="relative aspect-[4/3] bg-kampmax-muted">
          {listing.coverImage ? (
            <Image
              src={listing.coverImage}
              alt=""
              fill
              unoptimized
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-kampmax-text-secondary">
              Photos coming soon
            </div>
          )}
          {(listing.verified || listing.promoted) && (
            <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
              {listing.promoted && (
                <span className="rounded-full bg-primary-700 px-2.5 py-1 text-[11px] font-bold text-white">{PROMOTED_LABEL}</span>
              )}
              {listing.verified && (
                <span className="flex items-center gap-1 rounded-full bg-success-600 px-2.5 py-1 text-[11px] font-bold text-white">
                  <ShieldCheck className="h-3 w-3" aria-hidden />
                  Verified listing
                </span>
              )}
            </div>
          )}
          {listing.category && (
            <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold text-white">
              {listing.category.name}
            </span>
          )}
        </div>
        <div className="space-y-1.5 p-4">
          <p className="flex items-baseline gap-1.5">
            <span className="text-xl font-extrabold text-primary-700">{price.amount}</span>
            {price.per && <span className="text-sm text-kampmax-text-secondary">{price.per}</span>}
          </p>
          <h2 className="line-clamp-2 font-bold text-kampmax-text">{listing.title}</h2>
          <p className="flex items-center gap-1 text-sm text-kampmax-text-secondary">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-500" aria-hidden />
            <span className="truncate">{place}</span>
          </p>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 border-t border-kampmax-border pt-2.5 text-sm text-neutral-700">
            {cardFacts(listing).map((fact) => {
              const Icon = factIcon(fact.kind);
              return (
                <li key={fact.kind} className="flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5 text-neutral-600" aria-hidden />
                  {fact.text}
                </li>
              );
            })}
          </ul>
          <p className="flex items-center gap-1 text-xs font-semibold text-success-700">
            <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="truncate">{[listing.agent.name, freshnessText(listing.lastAvailabilityConfirmedAt)].filter(Boolean).join(" · ")}</span>
          </p>
        </div>
      </Link>
      {onToggleSave && (
        <button
          type="button"
          onClick={onToggleSave}
          disabled={saving}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${listing.title} from saved` : `Save ${listing.title}`}
          className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-sm hover:bg-white disabled:opacity-60"
        >
          <Heart className={cn("h-4 w-4", saved ? "fill-error-600 text-error-600" : "text-neutral-700")} aria-hidden />
        </button>
      )}
    </article>
  );
}
