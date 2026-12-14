"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Truck } from "lucide-react";
import { Badge } from "@/components/atoms/Badge";
import { Button } from "@/components/atoms/Button";
import type { OrderShipments } from "@/hooks/use-order-shipments";
import {
  distanceText,
  feeChangeText,
  koboText,
  liveCount,
  shipmentTitle,
  splitChargeText,
  statusLabel,
  statusTone,
  type Tone,
} from "@/lib/delivery";
import { answerFee, answerSplit } from "@/services/deliveries";

const BADGE: Record<Tone, "success" | "warning" | "error" | "info" | "outline"> = {
  positive: "success",
  attention: "warning",
  bad: "error",
  info: "info",
  neutral: "outline",
};

/** The reason the server gave, or a plain fallback. */
export const reasonOf = (e: unknown, fallback: string): string =>
  e instanceof Error && e.message ? e.message : fallback;

/**
 * The buyer's shipments for an order: where each one stands, what delivery costs, and the two questions that can hold
 * up payment (a fee that went up, a second shipment that costs extra). Nothing shows for orders from before shipments.
 */
export function ShipmentsCard({ orderId, data }: { orderId: string; data: OrderShipments }) {
  const queryClient = useQueryClient();
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["shipments", orderId] });
    void queryClient.invalidateQueries({ queryKey: ["purchase-deliveries"] });
    void queryClient.invalidateQueries({ queryKey: ["order-splits", orderId] });
  };
  const fee = useMutation({
    mutationFn: (accept: boolean) => answerFee(data.feeApproval!.quoteId, accept),
    onSettled: refresh,
  });
  const split = useMutation({
    mutationFn: (accept: boolean) => answerSplit(data.split!.id, accept),
    onSettled: refresh,
  });

  const { shipments } = data;
  if (shipments.length === 0) return null;
  const count = liveCount(shipments);
  const busy = fee.isPending || split.isPending;
  const failure = fee.error ?? split.error;

  return (
    <section className="bg-white rounded-xl border border-kampmax-border p-4 space-y-3" aria-label="Shipments">
      <div className="flex items-center gap-2">
        <Truck className="w-4 h-4 text-kampmax-navy" />
        <h2 className="text-xs font-semibold text-kampmax-text uppercase tracking-wide">
          {count > 1 ? "Shipments" : "Delivery"}
        </h2>
      </div>

      {shipments.map((s) => {
        const far = distanceText(data.distances[s.id]?.distanceKm, data.distances[s.id]?.distanceEstimated ?? false);
        return (
          <div key={s.id} className="space-y-1 border-b border-kampmax-border pb-3 last:border-0 last:pb-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-kampmax-text">{shipmentTitle(s, count)}</p>
              <Badge variant={BADGE[statusTone(s.status)]}>{statusLabel(s.method, s.status)}</Badge>
            </div>
            {count > 1 &&
              s.items.map((i) => (
                <p key={i.id} className="text-xs text-kampmax-text-secondary">
                  {i.quantity} × {i.name}
                </p>
              ))}
            {s.method !== "self_pickup" && (
              <p className="text-xs text-kampmax-text-secondary">
                Delivery fee {koboText(s.feeKobo)}
                {far ? ` · ${far}` : ""}
              </p>
            )}
          </div>
        );
      })}

      {data.feeApproval && (
        <div className="rounded-lg border border-accent-200 bg-accent-50 p-3 space-y-2">
          <p className="text-sm text-kampmax-text">{feeChangeText(data.feeApproval)}</p>
          <div className="flex gap-2">
            <Button size="sm" disabled={busy} onClick={() => fee.mutate(true)}>
              Approve new fee
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => fee.mutate(false)}>
              Decline
            </Button>
          </div>
        </div>
      )}

      {data.split && (
        <div className="rounded-lg border border-accent-200 bg-accent-50 p-3 space-y-2">
          <p className="text-sm text-kampmax-text">{splitChargeText(data.split)}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={busy} onClick={() => split.mutate(true)}>
              Accept and pay {koboText(data.split.extraFeeKobo)} more
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => split.mutate(false)}>
              Keep it as one delivery
            </Button>
          </div>
        </div>
      )}

      {!!failure && (
        <p role="alert" className="text-xs text-kampmax-error">
          {reasonOf(failure, "We couldn't save your answer. Check your connection and try again.")}
        </p>
      )}
    </section>
  );
}
