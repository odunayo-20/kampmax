"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PROMOTION_TEMPLATES, templateInput } from "@/lib/promotion-templates";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useCreatePromotion, useVendorPromotionFormContext } from "@/hooks/use-vendor-promotions";
import { PromotionForm } from "@/components/vendor-promotions/PromotionForm";

export default function VendorPromotionNewPage() {
  return (
    <Suspense fallback={null}>
      <NewPromotion />
    </Suspense>
  );
}

/** `?template=` (from the customers pages) starts from that idea; otherwise the seller can pick one or start blank. */
function NewPromotion() {
  const router = useRouter();
  const template = useSearchParams().get("template");
  const start = templateInput(template);
  const contextQuery = useVendorPromotionFormContext();
  const create = useCreatePromotion();

  if (contextQuery.isPending) {
    return <div className="h-64 animate-pulse rounded-xl border border-kampmax-border bg-white" aria-hidden />;
  }
  if (contextQuery.isError || !contextQuery.data) {
    return (
      <div className="rounded-xl border border-error-200 bg-error-50 p-6 text-center">
        <p className="text-sm font-medium text-error-700">Couldn&apos;t load your products and categories.</p>
        <button type="button" onClick={() => contextQuery.refetch()} className="mt-2 text-xs font-semibold text-error-700 underline">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link
        href="/vendor/promotions"
        className="inline-flex items-center gap-1 text-xs font-medium text-kampmax-text-secondary hover:text-kampmax-blue"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Back to promotions
      </Link>

      <section aria-label="Start from an idea" className="rounded-xl border border-kampmax-border bg-white p-4">
        <p className="text-sm font-semibold text-kampmax-text">Start from an idea</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {PROMOTION_TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={template === t.id}
              onClick={() => router.replace(`/vendor/promotions/new?template=${t.id}`)}
              className={template === t.id ? "rounded-lg border border-primary-500 bg-primary-50 p-3 text-left" : "rounded-lg border border-kampmax-border p-3 text-left hover:border-primary-300"}
            >
              <span className="block text-sm font-semibold text-kampmax-text">{t.label}</span>
              <span className="block text-xs text-kampmax-text-secondary">{t.blurb}</span>
            </button>
          ))}
          <button
            type="button"
            aria-pressed={!start}
            onClick={() => router.replace("/vendor/promotions/new")}
            className={!start ? "rounded-lg border border-primary-500 bg-primary-50 p-3 text-left" : "rounded-lg border border-kampmax-border p-3 text-left hover:border-primary-300"}
          >
            <span className="block text-sm font-semibold text-kampmax-text">Start blank</span>
            <span className="block text-xs text-kampmax-text-secondary">Set up every detail yourself.</span>
          </button>
        </div>
      </section>

      <PromotionForm
        key={template ?? "blank"}
        start={start}
        context={contextQuery.data}
        title="New promotion"
        submitLabel="Save draft"
        onSubmit={async (input) => {
          const result = await create.mutateAsync(input);
          if (result.ok && result.promotion) {
            router.push(`/vendor/promotions/${result.promotion.id}`);
          }
          return result;
        }}
      />
    </div>
  );
}
