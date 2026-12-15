"use client";

import Image from "next/image";
import { useState } from "react";
import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A listing's photos, shown one at a time with a counter and a strip to jump between them. The app shows the same
 * photo at 4:3 and swipes between them.
 */
export function ListingGallery({ photos, title }: { photos: { url: string; caption?: string | null }[]; title: string }) {
  const [index, setIndex] = useState(0);
  if (photos.length === 0) {
    return (
      <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-xl bg-kampmax-muted text-sm text-kampmax-text-secondary">
        <ImageIcon className="h-8 w-8 text-neutral-400" aria-hidden />
        The agent has not added photos yet.
      </div>
    );
  }
  const current = photos[Math.min(index, photos.length - 1)];
  return (
    <div>
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-kampmax-muted">
        <Image
          key={current.url}
          src={current.url}
          alt={current.caption || `${title}, photo ${index + 1} of ${photos.length}`}
          fill
          unoptimized
          priority
          sizes="(max-width: 1024px) 100vw, 60vw"
          className="object-cover"
        />
        {photos.length > 1 && (
          <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-bold text-white">
            {index + 1} / {photos.length}
          </span>
        )}
      </div>
      {photos.length > 1 && (
        <ul className="mt-2 flex gap-2 overflow-x-auto pb-1" aria-label="Photos">
          {photos.map((photo, i) => (
            <li key={`${photo.url}-${i}`} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show photo ${i + 1} of ${photos.length}`}
                aria-current={i === index}
                className={cn(
                  "relative block h-16 w-20 overflow-hidden rounded-lg border-2 bg-kampmax-muted",
                  i === index ? "border-kampmax-blue" : "border-transparent opacity-80 hover:opacity-100"
                )}
              >
                <Image src={photo.url} alt="" fill unoptimized sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
