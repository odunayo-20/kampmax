"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import {
  NewSupportRequestForm,
  RelatedOption,
} from "@/components/support/NewSupportRequestForm";
import { SUPPORT_CATEGORY_OPTIONS } from "@/config/support";
import { useAuth } from "@/lib/auth-context";
import { fetchOrders } from "@/services/orders";
import { fetchMyWalletTransactions } from "@/services/wallet";
import type { SupportTicketCategory } from "@/types/admin";

/**
 * New support request. `order`, `transaction`, `category` and `subject` may
 * come from deep links ("Need help with this order?"). Ownership is verified
 * here so only the caller's resources are offered; the store re-verifies
 * anything attached before a ticket exists.
 */
export default function NewSupportRequestPage() {
  const searchParams = useSearchParams();
  const { user } = useAuth();

  // The signed-in user's real latest orders and payments: the backend needs their real ids.
  const orders = useQuery({
    queryKey: ["support", "related", "orders", user?.id ?? ""],
    enabled: !!user,
    queryFn: async () => (await fetchOrders({ page: 1, limit: 20 })).data,
  });
  const wallet = useQuery({
    queryKey: ["support", "related", "transactions", user?.id ?? ""],
    enabled: !!user,
    queryFn: () => fetchMyWalletTransactions({ page: 1, limit: 20 }),
  });

  const { relatedOptions, prefill, initialCategory, initialSubject } =
    useMemo(() => {
      const orderOptions = (user ? (orders.data ?? []) : []).map((order) => ({
        kind: "order" as const,
        id: order.backendId ?? order.id,
        number: order.id,
        label: `Order ${order.id}`,
      }));
      const transactionOptions = (user ? (wallet.data ?? []) : []).map((tx) => ({
        kind: "transaction" as const,
        id: tx.id,
        number: tx.id,
        label: `${tx.description} — ${tx.reference ?? tx.id}`,
      }));

      // Deep links carry the order number (or a transaction id); the request needs the real id.
      const orderParam = searchParams.get("order");
      const transactionParam = searchParams.get("transaction");
      const orderMatch = orderParam
        ? orderOptions.find((o) => o.id === orderParam || o.number === orderParam)
        : undefined;
      const txMatch = transactionParam
        ? transactionOptions.find((t) => t.id === transactionParam)
        : undefined;

      const rawCategory = searchParams.get("category");
      const category = (
        SUPPORT_CATEGORY_OPTIONS.some((c) => c.value === rawCategory) && rawCategory
          ? rawCategory
          : null
      ) as SupportTicketCategory | null;

      return {
        relatedOptions: [...orderOptions, ...transactionOptions] as RelatedOption[],
        prefill: orderMatch
          ? { kind: "order" as const, id: orderMatch.id }
          : txMatch
            ? { kind: "transaction" as const, id: txMatch.id }
            : (null as { kind: "order" | "transaction"; id: string } | null),
        initialCategory: category,
        initialSubject: searchParams.get("subject"),
      };
    }, [user, searchParams, orders.data, wallet.data]);

  return (
    <PageContainer className="space-y-4">
      <Breadcrumbs
        items={[
          { label: "Support", href: "/support" },
          { label: "New request" },
        ]}
      />

      <div className="flex items-center gap-3">
        <Link
          href="/support"
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-kampmax-muted"
          aria-label="Back to support"
        >
          <ArrowLeft className="h-5 w-5 text-kampmax-text" />
        </Link>
        <div>
          <h1 className="text-lg font-bold text-kampmax-text">
            Open a Support Request
          </h1>
          <p className="text-xs text-kampmax-text-secondary">
            Describe the problem and we&apos;ll follow up on the thread
          </p>
        </div>
      </div>

      {!user ? (
        <div className="rounded-xl border border-kampmax-border bg-white p-10 text-center text-sm text-kampmax-text-secondary">
          Sign in to open a support request.
        </div>
      ) : (
        <NewSupportRequestForm
          // The linked order arrives after the lists load; start the form again once it is known.
          key={prefill ? `${prefill.kind}:${prefill.id}` : "none"}
          user={user}
          relatedOptions={relatedOptions}
          initialCategory={initialCategory}
          initialSubject={initialSubject}
          prefill={prefill}
        />
      )}
    </PageContainer>
  );
}