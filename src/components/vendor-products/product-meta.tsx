"use client";

import type { BadgeVariant } from "@/components/admin/StatusBadge";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { useState } from "react";
import type { Product } from "@/types";
import { useRestockProduct } from "@/hooks/use-vendor-dashboard";
import { getRefusalMessage } from "@/lib/error-messages";
import { quickRestockOffer, stockText } from "@/lib/vendor-products-view";
import {
  type ProductPublishStatus,
  type ProductStockStatus,
  productPublishStatusLabel,
  productStockStatusLabel,
  productPublishStatusVariant,
  productStockStatusVariant,
  getStockStatus,
} from "@/types/vendor-products";

export function productPublishStatusBadgeVariant(status: ProductPublishStatus): BadgeVariant {
  return productPublishStatusVariant(status);
}

export function productStockStatusBadgeVariant(status: ProductStockStatus): BadgeVariant {
  return productStockStatusVariant(status);
}

export function ProductPublishBadge({ status }: { status: ProductPublishStatus }) {
  return (
    <StatusBadge
      variant={productPublishStatusBadgeVariant(status)}
      label={productPublishStatusLabel(status)}
    />
  );
}

export function ProductStockBadge({ status }: { status: ProductStockStatus }) {
  return (
    <StatusBadge
      variant={productStockStatusBadgeVariant(status)}
      label={productStockStatusLabel(status)}
    />
  );
}

export function ProductStockStatusForProduct({ product }: { product: Product }) {
  const stockStatus = getStockStatus(product.stock ?? 0, product.lowStockThreshold ?? 5);
  return <ProductStockBadge status={stockStatus} />;
}

export function getProductDisplayStatus(product: Product): {
  publishStatus: ProductPublishStatus;
  stockStatus: ProductStockStatus;
  availabilityStatus: Product["status"];
} {
  return {
    publishStatus: product.publishedStatus ?? "active",
    stockStatus: getStockStatus(product.stock ?? 0, product.lowStockThreshold ?? 5),
    availabilityStatus: product.status,
  };
}
const LEVEL_VARIANT = { ok: "success", unlimited: "neutral", low: "warning", out: "error" } as const;

/**
 * The stock in the mobile app's words ("Only 3 left", "No limit") and, for a low or sold-out product that can still
 * sell, +5 / +10 buttons. The server refuses a top-up if the stock moved meanwhile, and the list then shows the real number.
 */
export function ProductStockLine({ product }: { product: Product }) {
  const stock = stockText(product.stock, product.lowStockThreshold ?? 5);
  const offer = quickRestockOffer(product);
  const restock = useRestockProduct();
  const [error, setError] = useState<string | null>(null);
  const add = (n: number) => {
    setError(null);
    restock.mutate(
      { product, quantity: n },
      { onError: (e) => setError((e as { status?: number }).status === 409 ? "Stock just changed. Check the number and try again." : getRefusalMessage(e)) }
    );
  };
  return (
    <div className="space-y-1">
      <StatusBadge variant={LEVEL_VARIANT[stock.level] as BadgeVariant} label={stock.text} />
      {offer && (
        <div className="flex gap-1">
          {offer.map((n) => (
            <button
              key={n}
              type="button"
              disabled={restock.isPending}
              onClick={() => add(n)}
              className="rounded border border-kampmax-border px-1.5 py-0.5 text-[11px] font-semibold text-kampmax-text hover:bg-kampmax-muted disabled:opacity-50"
            >
              +{n}
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="text-[11px] text-error-600">{error}</p>}
    </div>
  );
}
