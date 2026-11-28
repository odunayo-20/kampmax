"use client";

import { useState } from "react";
import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Package, Search } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { fetchOrders } from "@/services/orders";
import { getVendorById } from "@/services/users";
import { PageContainer } from "@/components/layout/PageContainer";
import { OrderCard } from "@/components/orders/OrderCard";
import { Button } from "@/components/ui";
import { defaultOrderTab, emptyListText, matchesOrder, ORDER_TAB_LABEL, orderTab, ordersHeadline, type OrderTab } from "@/lib/buyer-orders";
import { cn } from "@/lib/utils";

/**
 * What the buyer has ordered, the same as the mobile app: "In progress" and "Past orders", opened on whatever is
 * still on its way. Only real orders from the server are shown; a failed load says so and offers to try again.
 */
export default function OrdersPage() {
  const { status } = useAuth();
  const signedIn = status === "authenticated";
  const [picked, setPicked] = useState<OrderTab | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const orders = useInfiniteQuery({
    queryKey: ["orders", "mine"],
    enabled: signedIn,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const res = await fetchOrders({ page: pageParam });
      if (res.error) throw res.error;
      return res;
    },
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });

  const items = orders.data?.pages.flatMap((p) => p.data) ?? [];
  const tab = picked ?? defaultOrderTab(items.map((o) => o.status));
  const counts: Record<OrderTab, number> = { active: 0, past: 0 };
  for (const o of items) counts[orderTab(o.status)] += 1;
  const searching = searchQuery.trim().length > 0;
  // A search looks through every order loaded, in both tabs.
  const shown = searching ? items.filter((o) => matchesOrder(o, searchQuery)) : items.filter((o) => orderTab(o.status) === tab);
  const headline = ordersHeadline(items.map((o) => o.status));
  const sellerName = (vendorId: string, name?: string) => name || getVendorById(vendorId)?.storeName || "A seller";

  let state: React.ReactNode = null;
  if (orders.isPending && signedIn) {
    state = <div className="h-40 animate-pulse rounded-xl bg-neutral-100" aria-hidden />;
  } else if (orders.isError && items.length === 0) {
    state = (
      <div role="alert" className="rounded-xl border border-kampmax-border bg-white p-8 text-center">
        <p className="text-sm font-semibold text-kampmax-text">Couldn&apos;t load your orders</p>
        <p className="mt-1 text-xs text-kampmax-text-secondary">Check your connection and try again.</p>
        <Button variant="outline" className="mt-4" onClick={() => void orders.refetch()}>Try again</Button>
      </div>
    );
  } else if (items.length === 0) {
    state = (
      <div className="rounded-xl border border-kampmax-border bg-white p-8 text-center">
        <Package className="mx-auto mb-3 h-10 w-10 text-kampmax-text-secondary" aria-hidden />
        <p className="text-sm font-semibold text-kampmax-text">No orders yet</p>
        <p className="mt-1 text-xs text-kampmax-text-secondary">When you buy something on campus, you can follow it here.</p>
        <Link href="/marketplace" className="mt-4 inline-block">
          <Button>Start shopping</Button>
        </Link>
      </div>
    );
  }

  return (
    <PageContainer>
      <div className="space-y-4">
        <h1 className="text-xl font-bold text-kampmax-text">My orders</h1>

        {state ?? (
          <>
            {headline && (
              <p role="status" className="rounded-lg bg-accent-50 px-3 py-2 text-sm font-semibold text-accent-700">
                {headline}
              </p>
            )}

            {items.length > 3 && (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-kampmax-text-secondary" aria-hidden />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Find an order by number, seller or product"
                  aria-label="Find an order"
                  className="h-10 w-full rounded-lg border border-kampmax-border bg-white pl-9 pr-4 text-sm focus:border-kampmax-blue focus:outline-none focus:ring-1 focus:ring-kampmax-blue"
                />
              </div>
            )}

            {!searching && (
              <div role="tablist" aria-label="Orders" className="flex gap-1 rounded-lg bg-kampmax-muted p-1">
                {(Object.keys(ORDER_TAB_LABEL) as OrderTab[])
                  .filter((t) => counts[t] > 0 || t === tab)
                  .map((t) => (
                    <button
                      key={t}
                      type="button"
                      role="tab"
                      aria-selected={tab === t}
                      onClick={() => setPicked(t)}
                      className={cn(
                        "flex flex-1 items-center justify-center gap-1.5 rounded-md py-2 text-sm font-medium",
                        tab === t ? "bg-white text-kampmax-navy shadow-sm" : "text-kampmax-text-secondary hover:text-kampmax-text"
                      )}
                    >
                      {ORDER_TAB_LABEL[t]}
                      <span className="text-[10px] font-bold opacity-70">{counts[t]}</span>
                    </button>
                  ))}
              </div>
            )}

            {shown.length === 0 ? (
              <p className="py-6 text-center text-sm text-kampmax-text-secondary">{emptyListText(tab, searching, !!orders.hasNextPage)}</p>
            ) : (
              <div className="space-y-3">
                {shown.map((order) => (
                  <OrderCard key={order.id} order={order} vendorName={sellerName(order.vendorId, order.vendorName)} />
                ))}
              </div>
            )}

            {orders.hasNextPage && (
              <div className="flex flex-col items-center gap-2 pt-2">
                {orders.isFetchNextPageError && (
                  <p role="alert" className="text-xs text-kampmax-error">Couldn&apos;t load older orders. Try again.</p>
                )}
                <Button variant="outline" onClick={() => void orders.fetchNextPage()} disabled={orders.isFetchingNextPage}>
                  {orders.isFetchingNextPage ? "Loading…" : "Load older orders"}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </PageContainer>
  );
}
