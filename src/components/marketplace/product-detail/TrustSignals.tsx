"use client";

import { BadgeCheck, ShieldCheck } from "lucide-react";

interface TrustSignalsProps {
  /** Only claim "Verified seller" for a store that is actually verified. */
  vendorVerified?: boolean;
}

/** What actually protects the buyer, said plainly (the mobile app says the same next to Add to cart). */
export const PAYMENT_HELD_NOTE = "Kampmax holds your payment until you receive your order.";

export function TrustSignals({ vendorVerified = false }: TrustSignalsProps) {
  return (
    <section className="space-y-2 rounded-[10px] border border-neutral-200 bg-white p-3 text-sm text-neutral-700">
      <p className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 shrink-0 text-success-600" aria-hidden />
        {PAYMENT_HELD_NOTE}
      </p>
      {vendorVerified && (
        <p className="flex items-center gap-2">
          <BadgeCheck className="h-4 w-4 shrink-0 text-primary-600" aria-hidden />
          Verified seller
        </p>
      )}
    </section>
  );
}
