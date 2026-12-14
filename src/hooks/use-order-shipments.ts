"use client";

import { useQuery } from "@tanstack/react-query";
import { splitAwaitingBuyer, type FeeApproval, type Shipment, type SplitRequest } from "@/lib/delivery";
import {
  fetchOrderShipments,
  fetchOrderSplits,
  fetchPurchaseDeliveries,
  type PurchaseDelivery,
} from "@/services/deliveries";

export interface OrderShipments {
  shipments: Shipment[];
  /** How far each shipment goes, by shipment id. Empty for orders placed before distance pricing. */
  distances: Record<string, PurchaseDelivery>;
  /** A delivery fee that went up and waits for the buyer's yes, if any. */
  feeApproval: FeeApproval | null;
  /** A second-shipment charge that waits for the buyer's yes, if any. */
  split: SplitRequest | undefined;
  isPending: boolean;
}

/** What the buyer's order page needs to know about shipments, read once and shared by the cards that use it. */
export function useOrderShipments(orderId: string | undefined, purchaseId: string | null | undefined): OrderShipments {
  const enabled = !!orderId;
  const shipments = useQuery({
    queryKey: ["shipments", orderId],
    queryFn: () => fetchOrderShipments(orderId as string),
    enabled,
  });
  const purchase = useQuery({
    queryKey: ["purchase-deliveries", purchaseId],
    queryFn: () => fetchPurchaseDeliveries(purchaseId as string),
    enabled: enabled && !!purchaseId,
  });
  const splits = useQuery({
    queryKey: ["order-splits", orderId],
    queryFn: () => fetchOrderSplits(orderId as string),
    enabled,
  });

  const distances = Object.fromEntries(
    (purchase.data ?? []).filter((d) => d.orderId === orderId).map((d) => [d.deliveryId, d])
  );
  const feeApproval = Object.values(distances).find((d) => d.pendingApproval)?.pendingApproval ?? null;
  return {
    shipments: shipments.data ?? [],
    distances,
    feeApproval,
    split: splitAwaitingBuyer(splits.data ?? []),
    isPending: shipments.isPending && enabled,
  };
}
