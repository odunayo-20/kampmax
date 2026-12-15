"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Briefcase, ChevronRight, MapPin, Package, Receipt } from "lucide-react";
import { FallbackImage } from "@/components/ui/FallbackImage";
import { OrderStatusBadge } from "@/components/atoms/Badge";
import { fulfillmentStatusLabel } from "@/components/vendor-orders/orders-meta";
import { mapsUrl, type CardRef } from "@/lib/chat-refs";
import { getStaticMapUrl } from "@/lib/maps/config";
import { cn, formatNaira } from "@/lib/utils";
import { fetchOrderById } from "@/services/orders";
import { fetchProductById } from "@/services/products";
import { fetchVendorOrder } from "@/services/vendor-orders-api";
import { ServiceCard } from "./ServiceCard";

interface Summary {
  loading: boolean;
  gone: boolean;
  kicker: string;
  title: string;
  detail: string;
  image: string | null;
  href: string | null;
  external?: boolean;
  badge?: React.ReactNode;
}

/**
 * What a shared product, order or place looks like, loaded fresh each time: the shared line carries only an
 * id or a coordinate, so a forged line can show nothing the viewer could not already open.
 */
function useRefSummary(chatRef: CardRef, asSeller: boolean): Summary {
  const id = chatRef.kind === "place" ? "" : chatRef.id;
  const product = useQuery({
    queryKey: ["chat-ref", "product", id],
    enabled: chatRef.kind === "product",
    retry: false,
    queryFn: async () => {
      const { data } = await fetchProductById(id);
      if (!data) throw new Error("gone");
      return data;
    },
  });
  const order = useQuery({
    queryKey: ["chat-ref", asSeller ? "vendor-order" : "order", id],
    enabled: chatRef.kind === "order",
    retry: false,
    queryFn: async () => {
      if (asSeller) {
        const o = await fetchVendorOrder(id);
        return { number: o.orderNumber ?? o.id, total: o.totals.customerTotal, badge: <span className="text-xs font-semibold">{fulfillmentStatusLabel(o.fulfillmentStatus)}</span> };
      }
      const { data } = await fetchOrderById(id);
      if (!data) throw new Error("gone");
      return { number: data.id, total: data.total, badge: <OrderStatusBadge status={data.status} /> };
    },
  });

  const base = { loading: false, gone: false, detail: "", image: null, href: null } as const;
  if (chatRef.kind === "place") {
    return { ...base, kicker: "Location", title: "Shared location", detail: "Open in Maps", href: mapsUrl(chatRef.lat, chatRef.lng), external: true };
  }
  if (chatRef.kind === "product") {
    if (product.isError) return { ...base, gone: true, kicker: "Product", title: "This product is no longer available" };
    const p = product.data;
    return { ...base, loading: !p, kicker: "Product", title: p?.title ?? "", detail: p ? formatNaira(p.price) : "", image: p?.images?.[0] ?? null, href: `/marketplace/${id}` };
  }
  if (order.isError) return { ...base, gone: true, kicker: "Order", title: "This order can't be opened" };
  const o = order.data;
  return { ...base, loading: !o, kicker: "Order", title: o ? `#${o.number}` : "", detail: o ? formatNaira(o.total) : "", badge: o?.badge, href: asSeller ? `/vendor/orders/${id}` : `/orders/${id}` };
}

/** A shared product, order or place as a card that opens it (a service uses the existing service card). */
export function ChatRefCard({ chatRef, asSeller, compact, className }: { chatRef: CardRef; asSeller: boolean; compact?: boolean; className?: string }) {
  const sum = useRefSummary(chatRef, asSeller);
  const [pictureFailed, setPictureFailed] = useState(false);
  const picture = chatRef.kind === "place" && !pictureFailed ? getStaticMapUrl(chatRef.lat, chatRef.lng) : null;
  if (chatRef.kind === "service") return <ServiceCard serviceId={chatRef.id} />;

  const Icon = chatRef.kind === "place" ? MapPin : chatRef.kind === "order" ? Receipt : chatRef.kind === "product" ? Package : Briefcase;
  const body = picture ? (
    <div className="w-full">
      <div className="relative h-28 w-full overflow-hidden rounded-lg bg-neutral-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={picture} alt="" loading="lazy" onError={() => setPictureFailed(true)} className="h-full w-full object-cover" />
        <MapPin className="absolute left-1/2 top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-full fill-error-600 text-white drop-shadow" aria-hidden />
      </div>
      <div className="mt-2 flex items-center gap-2 px-1">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-kampmax-text-secondary">{sum.kicker}</p>
          <p className="truncate text-sm font-semibold">{sum.title}</p>
          <p className="text-xs text-kampmax-text-secondary">{sum.detail}</p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-kampmax-text-secondary" aria-hidden />
      </div>
    </div>
  ) : (
    <>
      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-neutral-100 text-neutral-400">
        {sum.image ? (
          <FallbackImage src={sum.image} alt="" fill sizes="48px" className="object-cover" fallback={<Icon className="h-5 w-5" aria-hidden />} />
        ) : (
          <Icon className="h-5 w-5" aria-hidden />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-kampmax-text-secondary">{sum.kicker}</p>
        {sum.loading ? <div className="mt-1 h-3 w-28 animate-pulse rounded bg-kampmax-muted" /> : <p className={cn("text-sm font-semibold", compact ? "truncate" : "line-clamp-2")}>{sum.title}</p>}
        {(sum.detail || sum.badge) && (
          <p className="mt-0.5 flex items-center gap-2 truncate text-xs text-kampmax-text-secondary">
            {sum.detail}
            {sum.badge}
          </p>
        )}
      </div>
      {sum.href && !sum.gone && <ChevronRight className="h-4 w-4 shrink-0 text-kampmax-text-secondary" aria-hidden />}
    </>
  );
  const box = cn(
    picture ? "block w-64 max-w-full rounded-xl border border-kampmax-border bg-white p-1.5 text-left text-kampmax-text sm:w-72" : "flex w-64 max-w-full items-center gap-3 rounded-xl border border-kampmax-border bg-white p-2 text-left text-kampmax-text sm:w-72",
    compact && "w-full border-primary-100 bg-primary-50 sm:w-full",
    className
  );
  if (!sum.href || sum.gone) return <div className={box}>{body}</div>;
  if (sum.external) {
    return (
      <a href={sum.href} target="_blank" rel="noopener noreferrer" className={cn(box, "hover:opacity-90")}>
        {body}
      </a>
    );
  }
  return (
    <Link href={sum.href} className={cn(box, "hover:opacity-90")}>
      {body}
    </Link>
  );
}
