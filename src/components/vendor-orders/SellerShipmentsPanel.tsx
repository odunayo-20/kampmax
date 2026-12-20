"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Truck } from "lucide-react";
import { Badge } from "@/components/atoms/Badge";
import { Button } from "@/components/atoms/Button";
import { reasonOf } from "@/components/orders/ShipmentsCard";
import {
  FAILURE_REASONS,
  SPLIT_REASONS,
  canRequestSplit,
  koboText,
  liveCount,
  moveLabel,
  sellerMoves,
  shipmentTitle,
  splitPlan,
  statusLabel,
  statusTone,
  type DeliveryStatus,
  type FailureReason,
  type SplitReason,
  type Tone,
} from "@/lib/delivery";
import { cancelSplit, fetchOrderShipments, fetchOrderSplits, moveShipment, requestSplit } from "@/services/deliveries";

const BADGE: Record<Tone, "success" | "warning" | "error" | "info" | "outline"> = {
  positive: "success",
  attention: "warning",
  bad: "error",
  info: "info",
  neutral: "outline",
};

/**
 * The seller's shipments on one order: each part's status and next move, a reason when a delivery fails, and a request
 * to send the order in two. The seller never sets a fee; Kampmax answers the request.
 */
export function SellerShipmentsPanel({ orderId, paid, deferred }: { orderId: string; paid: boolean; deferred?: boolean }) {
  const queryClient = useQueryClient();
  const shipments = useQuery({ queryKey: ["shipments", orderId], queryFn: () => fetchOrderShipments(orderId), enabled: paid || !!deferred });
  const splits = useQuery({ queryKey: ["order-splits", orderId], queryFn: () => fetchOrderSplits(orderId), enabled: paid });
  const [failing, setFailing] = useState<string | null>(null);
  const [failure, setFailure] = useState<FailureReason | "">("");
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState<SplitReason | "">("");
  const [moved, setMoved] = useState<string[]>([]);
  const [note, setNote] = useState("");

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["shipments", orderId] });
    void queryClient.invalidateQueries({ queryKey: ["order-splits", orderId] });
    void queryClient.invalidateQueries({ queryKey: ["vendor-orders"] });
  };
  const move = useMutation({
    mutationFn: (v: { id: string; to: DeliveryStatus; reason?: FailureReason }) =>
      moveShipment(v.id, v.to, v.reason ? { reason: v.reason } : {}),
    onSuccess: () => {
      setFailing(null);
      setFailure("");
    },
    onSettled: refresh,
  });
  const ask = useMutation({
    mutationFn: (v: { deliveryId: string; reason: SplitReason; plan: NonNullable<ReturnType<typeof splitPlan>> }) =>
      requestSplit(v.deliveryId, { reason: v.reason, note: note.trim() || undefined, plan: v.plan }),
    onSuccess: () => {
      setAsking(false);
      setReason("");
      setMoved([]);
      setNote("");
    },
    onSettled: refresh,
  });
  const withdraw = useMutation({ mutationFn: cancelSplit, onSettled: refresh });

  const rows = shipments.data ?? [];
  if ((!paid && !deferred) || rows.length === 0) return null;
  const count = liveCount(rows);
  const items = rows[0].items;
  const open = (splits.data ?? []).find(
    (s) => s.status === "REQUESTED" || (s.status === "APPROVED" && s.studentApproval === "REQUIRED")
  );
  const plan = splitPlan(items.map((i) => i.id), moved);
  const problem = move.error ?? ask.error ?? withdraw.error;

  return (
    <section className="bg-white rounded-xl border border-kampmax-border p-4 space-y-3" aria-label="Shipments">
      <div className="flex items-center gap-2">
        <Truck className="w-4 h-4 text-kampmax-navy" />
        <h2 className="text-xs font-semibold text-kampmax-text uppercase tracking-wide">
          {count > 1 ? "Shipments" : "Delivery"}
        </h2>
      </div>

      {rows.map((s) => (
        <div key={s.id} className="space-y-2 border-b border-kampmax-border pb-3 last:border-0 last:pb-0">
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
            <p className="text-xs text-kampmax-text-secondary">Delivery fee {koboText(s.feeKobo)}</p>
          )}
          {sellerMoves(s, count).map((to) =>
            to === "FAILED" ? (
              failing === s.id ? (
                <div key={to} className="space-y-2">
                  <select
                    aria-label="Why did it fail?"
                    className="w-full rounded-lg border border-kampmax-border px-3 py-2 text-sm"
                    value={failure}
                    onChange={(e) => setFailure(e.target.value as FailureReason | "")}
                  >
                    <option value="">Why did it fail?</option>
                    {FAILURE_REASONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={!failure || move.isPending}
                      onClick={() => failure && move.mutate({ id: s.id, to, reason: failure })}
                    >
                      Confirm: it failed
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setFailing(null)}>
                      Back
                    </Button>
                  </div>
                </div>
              ) : (
                <Button key={to} size="sm" variant="outline" onClick={() => setFailing(s.id)}>
                  {moveLabel(s.status, to)}
                </Button>
              )
            ) : (
              <Button key={to} size="sm" disabled={move.isPending} onClick={() => move.mutate({ id: s.id, to })}>
                {moveLabel(s.status, to)}
              </Button>
            )
          )}
        </div>
      ))}

      {open ? (
        <div className="space-y-2">
          <p className="text-xs text-kampmax-text-secondary">
            {open.status === "REQUESTED"
              ? "Your request to send this in two parts is waiting for Kampmax."
              : "Waiting for the buyer to accept the extra delivery charge."}
          </p>
          {open.status === "REQUESTED" && (
            <Button size="sm" variant="outline" disabled={withdraw.isPending} onClick={() => withdraw.mutate(open.id)}>
              Withdraw request
            </Button>
          )}
        </div>
      ) : paid && canRequestSplit(rows) && items.length > 1 ? (
        asking ? (
          <div className="space-y-3">
            <select
              aria-label="Why send it in two parts?"
              className="w-full rounded-lg border border-kampmax-border px-3 py-2 text-sm"
              value={reason}
              onChange={(e) => setReason(e.target.value as SplitReason | "")}
            >
              <option value="">Why send it in two parts?</option>
              {SPLIT_REASONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
            <fieldset className="space-y-1">
              <legend className="text-xs font-semibold text-kampmax-text">Which items go in the second part?</legend>
              {items.map((i) => (
                <label key={i.id} className="flex items-center gap-2 text-sm text-kampmax-text">
                  <input
                    type="checkbox"
                    checked={moved.includes(i.id)}
                    onChange={(e) => setMoved((m) => (e.target.checked ? [...m, i.id] : m.filter((x) => x !== i.id)))}
                  />
                  {i.quantity} × {i.name}
                </label>
              ))}
            </fieldset>
            {moved.length > 0 && !plan && (
              <p className="text-xs text-kampmax-text-secondary">Leave at least one item in the first part.</p>
            )}
            <textarea
              aria-label="Note for Kampmax (optional)"
              placeholder="Note for Kampmax (optional)"
              rows={3}
              className="w-full rounded-lg border border-kampmax-border px-3 py-2 text-sm"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={!reason || !plan || ask.isPending}
                onClick={() => reason && plan && ask.mutate({ deliveryId: rows[0].id, reason, plan })}
              >
                Send request
              </Button>
              <Button size="sm" variant="outline" onClick={() => setAsking(false)}>
                Back
              </Button>
            </div>
          </div>
        ) : (
          <button type="button" className="text-sm font-semibold text-kampmax-navy" onClick={() => setAsking(true)}>
            Send in two parts
          </button>
        )
      ) : null}

      {!!problem && (
        <p role="alert" className="text-xs text-kampmax-error">
          {reasonOf(problem, "That didn't go through. Refresh and check the order.")}
        </p>
      )}
    </section>
  );
}
