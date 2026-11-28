"use client";

import { Package, ChevronRight } from "lucide-react";
import { formatNaira, timeAgo } from "@/lib/utils";
import { FulfillmentBadge, ReturnBadge, PaymentBadge, DeliveryMethodTag, ParentOrderTag } from "./OrderBadges";
import type { VendorOrder } from "@/types/vendor-orders";
import { isFresh, quickStep } from "@/lib/vendor-orders-view";
import { OrderQuickStep } from "./OrderQuickStep";

interface OrdersGridProps {
  orders: VendorOrder[];
  onView: (order: VendorOrder) => void;
}

export function OrdersGrid({ orders, onView }: OrdersGridProps) {
  return (
    <div className="space-y-2">
      {orders.map((order) => {
        const multiVendor = order.parentOrderId !== order.id;
        return (
          <div key={order.id} className={isFresh(order) ? "rounded-xl border border-warning-300 bg-warning-50/60" : "rounded-xl border border-kampmax-border bg-white"}>
          <button
            type="button"
            onClick={() => onView(order)}
            className="w-full rounded-xl p-4 text-left transition-colors hover:bg-kampmax-muted/50"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-kampmax-text">{order.orderNumber ?? order.id}</span>
                {multiVendor && <ParentOrderTag label="Multi-vendor order" />}
              </div>
              <div className="flex flex-wrap justify-end gap-1">
                <FulfillmentBadge status={order.fulfillmentStatus} />
                <ReturnBadge status={order.returnStatus} />
              </div>
            </div>

            <p className="text-sm font-medium text-kampmax-text">{order.customer.displayName}</p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-kampmax-text-secondary">
              <Package className="h-3.5 w-3.5 text-kampmax-blue" aria-hidden />
              <span className="truncate">{order.items.map((i) => `${i.quantity}× ${i.title}`).join(", ")}</span>
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="text-sm font-bold tabular-nums text-kampmax-text">
                You get {formatNaira(order.totals.vendorPayout ?? order.totals.vendorSubtotal)}
              </span>
              <PaymentBadge status={order.paymentStatus} />
              <DeliveryMethodTag method={order.deliveryMethod} />
              <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-kampmax-text-secondary">
                {timeAgo(order.createdAt)}
                <ChevronRight className="h-3.5 w-3.5" aria-hidden />
              </span>
            </div>
          </button>
          {quickStep(order) && (
            <div className="flex justify-end border-t border-kampmax-border px-4 py-2">
              <OrderQuickStep order={order} />
            </div>
          )}
          </div>
        );
      })}
    </div>
  );
}