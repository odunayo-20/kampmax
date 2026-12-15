"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, ChevronLeft, ChevronRight, MapPin, Package, Plus, Receipt } from "lucide-react";
import { OrderStatusBadge } from "@/components/atoms/Badge";
import { fulfillmentStatusLabel } from "@/components/vendor-orders/orders-meta";
import { FallbackImage } from "@/components/ui/FallbackImage";
import { getDevicePosition } from "@/lib/maps/geolocation";
import { proposalProblem, type ChatRef } from "@/lib/chat-refs";
import { cn, formatDateShort, formatNaira } from "@/lib/utils";
import { fetchOrders } from "@/services/orders";
import { fetchProducts } from "@/services/products";
import { fetchVendorOrders } from "@/services/vendor-orders-api";

type Pane = "menu" | "products" | "orders" | "location" | "time";

export interface ShareTarget {
  vendorId: string | null;
  asSeller: boolean;
  peerUserId: string;
  peerName: string;
}

/** The "+" beside the message box: send a product, an order or where you are, instead of describing it. Tapping an item sends it at once. */
export function ShareMenu({ target, onShare }: { target: ShareTarget; onShare: (ref: ChatRef) => void }) {
  const [open, setOpen] = useState(false);
  const [pane, setPane] = useState<Pane>("menu");

  function close() {
    setOpen(false);
    setPane("menu");
  }
  function share(ref: ChatRef) {
    onShare(ref);
    close();
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-label="Send a product, order or location"
        aria-expanded={open}
        className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700 hover:bg-primary-100"
      >
        <Plus className={cn("h-5 w-5 transition-transform", open && "rotate-45")} aria-hidden />
      </button>
      {open && (
        <div role="dialog" aria-label="Send in this chat" className="absolute bottom-12 left-0 z-20 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-kampmax-border bg-white p-2 shadow-lg">
          {pane === "menu" ? (
            <ul>
              {target.vendorId && (
                <MenuItem Icon={Package} title="A product" hint={target.asSeller ? "From your store" : `From ${target.peerName || "their"} store`} onClick={() => setPane("products")} />
              )}
              {target.vendorId && (
                <MenuItem Icon={Receipt} title="An order" hint={target.asSeller ? "An order from this customer" : "An order you placed with this store"} onClick={() => setPane("orders")} />
              )}
              <MenuItem Icon={CalendarClock} title="A time to meet" hint="They can accept or say they can't make it" onClick={() => setPane("time")} />
              <MenuItem Icon={MapPin} title="My location" hint="A meeting or pickup spot" onClick={() => setPane("location")} />
            </ul>
          ) : (
            <div>
              <button type="button" onClick={() => setPane("menu")} className="mb-1 flex items-center gap-1 px-2 py-1 text-xs font-semibold text-kampmax-text-secondary hover:text-kampmax-text">
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden /> Back
              </button>
              {pane === "products" && target.vendorId && <ProductPane vendorId={target.vendorId} onPick={(id) => share({ kind: "product", id })} />}
              {pane === "orders" && target.vendorId && <OrderPane target={target} vendorId={target.vendorId} onPick={(id) => share({ kind: "order", id })} />}
              {pane === "time" && <TimePane onPropose={(at) => share({ kind: "time", at })} />}
              {pane === "location" && <LocationPane peerName={target.peerName} onPlace={(lat, lng) => share({ kind: "place", lat, lng })} />}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MenuItem({ Icon, title, hint, onClick }: { Icon: typeof Package; title: string; hint: string; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-kampmax-muted/60">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-50 text-primary-700">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-kampmax-text">{title}</span>
          <span className="block truncate text-xs text-kampmax-text-secondary">{hint}</span>
        </span>
        <ChevronRight className="h-4 w-4 text-kampmax-text-secondary" aria-hidden />
      </button>
    </li>
  );
}

function PaneNote({ children }: { children: React.ReactNode }) {
  return <p className="px-2 py-3 text-xs text-kampmax-text-secondary">{children}</p>;
}

function ProductPane({ vendorId, onPick }: { vendorId: string; onPick: (id: string) => void }) {
  const [search, setSearch] = useState("");
  const products = useQuery({
    queryKey: ["chat-share", "products", vendorId, search.trim()],
    queryFn: async () => (await fetchProducts({ vendorId, status: "ACTIVE", search: search.trim() || undefined, limit: 20 })).data,
  });
  return (
    <div>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search products"
        aria-label="Search products"
        className="mb-1 w-full rounded-lg border border-kampmax-border px-3 py-2 text-sm focus:border-kampmax-blue focus:outline-none"
      />
      <ul className="max-h-64 overflow-y-auto">
        {products.isPending ? (
          <PaneNote>Loading…</PaneNote>
        ) : products.isError || !products.data ? (
          <PaneNote>Couldn&apos;t load the products. Check your connection and try again.</PaneNote>
        ) : products.data.length === 0 ? (
          <PaneNote>{search.trim() ? "No product matches that." : "This store has no products on sale yet."}</PaneNote>
        ) : (
          products.data.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onPick(p.id)} aria-label={`Send ${p.title}, ${formatNaira(p.price)}`} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-kampmax-muted/60">
                <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-neutral-100">
                  {p.images?.[0] && <FallbackImage src={p.images[0]} alt="" fill sizes="40px" className="object-cover" fallback={null} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{p.title}</span>
                  <span className="block text-xs text-kampmax-text-secondary">{formatNaira(p.price)}</span>
                </span>
                <span className="text-xs font-semibold text-primary-700">Send</span>
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

interface OrderRow {
  id: string;
  number: string;
  total: number;
  createdAt: string;
  badge: React.ReactNode;
}

function OrderPane({ target, vendorId, onPick }: { target: ShareTarget; vendorId: string; onPick: (id: string) => void }) {
  const orders = useQuery({
    queryKey: ["chat-share", "orders", target.asSeller ? target.peerUserId : vendorId],
    queryFn: async (): Promise<OrderRow[]> => {
      if (target.asSeller) {
        const page = await fetchVendorOrders({ customerId: target.peerUserId, pageSize: 20 });
        return page.items.map((o) => ({ id: o.id, number: o.orderNumber ?? o.id, total: o.totals.customerTotal, createdAt: o.createdAt, badge: <span className="text-xs font-semibold">{fulfillmentStatusLabel(o.fulfillmentStatus)}</span> }));
      }
      // The buyer's list is every store's orders, newest first: look through the latest ones for this store.
      const page = await fetchOrders({ limit: 50 });
      return page.data
        .filter((o) => o.vendorId === vendorId)
        .map((o) => ({ id: o.backendId ?? o.id, number: o.id, total: o.total, createdAt: o.createdAt, badge: <OrderStatusBadge status={o.status} /> }));
    },
  });
  return (
    <ul className="max-h-64 overflow-y-auto">
      {orders.isPending ? (
        <PaneNote>Loading…</PaneNote>
      ) : orders.isError || !orders.data ? (
        <PaneNote>Couldn&apos;t load the orders. Check your connection and try again.</PaneNote>
      ) : orders.data.length === 0 ? (
        <PaneNote>There are no orders between you two yet.</PaneNote>
      ) : (
        orders.data.map((o) => (
          <li key={o.id}>
            <button type="button" onClick={() => onPick(o.id)} aria-label={`Send order ${o.number}, ${formatNaira(o.total)}`} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-kampmax-muted/60">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">#{o.number}</span>
                <span className="flex items-center gap-2 text-xs text-kampmax-text-secondary">
                  {formatNaira(o.total)} · {formatDateShort(o.createdAt)}
                  {o.badge}
                </span>
              </span>
              <span className="text-xs font-semibold text-primary-700">Send</span>
            </button>
          </li>
        ))
      )}
    </ul>
  );
}

function TimePane({ onPropose }: { onPropose: (at: string) => void }) {
  const [value, setValue] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  function send() {
    // The box reads in the viewer's own time; the line carries one exact moment.
    const when = new Date(value);
    const bad = value ? proposalProblem(when) : "Choose a date and time.";
    if (bad) return setProblem(bad);
    onPropose(when.toISOString());
  }

  return (
    <div className="px-2 pb-2">
      <p className="text-xs text-kampmax-text-secondary">Suggest when to meet or hand over. The other person can accept or say they can&apos;t make it.</p>
      <label htmlFor="proposed-time" className="mt-2 block text-xs font-semibold">
        Date and time
      </label>
      <input
        id="proposed-time"
        type="datetime-local"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setProblem(null);
        }}
        className="mt-1 w-full rounded-lg border border-kampmax-border px-3 py-2 text-sm focus:border-kampmax-blue focus:outline-none"
      />
      {problem && (
        <p role="alert" className="mt-2 text-xs font-medium text-kampmax-error">
          {problem}
        </p>
      )}
      <button type="button" onClick={send} disabled={!value} className="mt-3 w-full rounded-xl bg-kampmax-blue px-4 py-2 text-sm font-semibold text-white hover:bg-kampmax-blue/90 disabled:opacity-60">
        Send time
      </button>
    </div>
  );
}

function LocationPane({ peerName, onPlace }: { peerName: string; onPlace: (lat: number, lng: number) => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setProblem(null);
    try {
      const fix = await getDevicePosition();
      onPlace(fix.latitude, fix.longitude);
    } catch (error) {
      setProblem(error instanceof Error && error.message ? error.message : "Couldn't find where you are. Try again where the signal is better.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-2 pb-2">
      <p className="text-xs text-kampmax-text-secondary">
        This sends where you are right now to everyone in this chat{peerName ? `, including ${peerName}` : ""}. It is rounded to about 10 metres and will not follow you as you move.
      </p>
      {problem && (
        <p role="alert" className="mt-2 text-xs font-medium text-kampmax-error">
          {problem}
        </p>
      )}
      <button type="button" onClick={() => void send()} disabled={busy} className="mt-3 w-full rounded-xl bg-kampmax-blue px-4 py-2 text-sm font-semibold text-white hover:bg-kampmax-blue/90 disabled:opacity-60">
        {busy ? "Finding you…" : "Send my location"}
      </button>
    </div>
  );
}
