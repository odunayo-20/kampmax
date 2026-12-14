"use client";

import { useState } from "react";
import { useAdminSession } from "@/lib/admin/admin-auth-context";
import { canAdminPerform } from "@/lib/admin/permissions";
import { FAILURE_LABEL, METHOD_LABEL, STATUSES, STATUS_LABEL, koboToNaira, moveLabel, statusVariant } from "@/lib/admin/delivery";
import { useAdminDelivery, useAdminDeliveries, useDeliveryChange } from "@/hooks/admin/use-admin-delivery";
import { deliveryService } from "@/services/admin/delivery.api";
import { timeAgo } from "@/lib/utils";
import type { DeliveryMethod, DeliveryStatus, FailureReason } from "@/types/delivery";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { LoadingSkeleton } from "@/components/admin/LoadingSkeleton";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { BUTTON_PLAIN, Card, INPUT, Problem, messageOf } from "./fields";

/** Every shipment. Filter to Failed to watch deliveries that did not arrive; open one to see its history and move it on. */
export function DeliveriesPanel({ initialStatus }: { initialStatus?: DeliveryStatus }) {
  const [status, setStatus] = useState<DeliveryStatus | "">(initialStatus ?? "");
  const [method, setMethod] = useState<DeliveryMethod | "">("");
  const [openId, setOpenId] = useState<string | null>(null);
  const list = useAdminDeliveries({ status: status || undefined, method: method || undefined });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select aria-label="Status" className={`${INPUT} w-44`} value={status} onChange={(e) => setStatus(e.target.value as DeliveryStatus | "")}>
          <option value="">Every status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        <select aria-label="Who delivers" className={`${INPUT} w-44`} value={method} onChange={(e) => setMethod(e.target.value as DeliveryMethod | "")}>
          <option value="">Every method</option>
          {(Object.keys(METHOD_LABEL) as DeliveryMethod[]).map((m) => (
            <option key={m} value={m}>
              {METHOD_LABEL[m]}
            </option>
          ))}
        </select>
        <button className={BUTTON_PLAIN} onClick={() => setStatus("FAILED")}>
          Failed deliveries
        </button>
      </div>

      {list.isPending ? (
        <LoadingSkeleton />
      ) : list.isError ? (
        <ErrorState onRetry={() => void list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyState title="No deliveries here" message={status === "FAILED" ? "No delivery has failed." : "Deliveries appear once orders are placed with the new checkout."} />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-kampmax-border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-kampmax-muted/50 text-xs text-kampmax-text-secondary">
              <tr>
                <th className="px-3 py-2">Order</th>
                <th className="px-3 py-2">Seller</th>
                <th className="px-3 py-2">Who delivers</th>
                <th className="px-3 py-2">Fee</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Updated</th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((d) => (
                <tr key={d.id} className="cursor-pointer border-t border-kampmax-border hover:bg-kampmax-muted/40" onClick={() => setOpenId(openId === d.id ? null : d.id)}>
                  <td className="px-3 py-2 font-medium">
                    {d.orderNumber}
                    {d.sequence > 1 ? ` · part ${d.sequence}` : ""}
                  </td>
                  <td className="px-3 py-2">{d.storeName}</td>
                  <td className="px-3 py-2">{METHOD_LABEL[d.method]}</td>
                  <td className="px-3 py-2 tabular-nums">{d.method === "self_pickup" ? "—" : koboToNaira(Number(d.feeKobo))}</td>
                  <td className="px-3 py-2">
                    <StatusBadge variant={statusVariant(d.status)} label={STATUS_LABEL[d.status]} />
                    {d.failureReason && <span className="ml-2 text-xs text-kampmax-text-secondary">{FAILURE_LABEL[d.failureReason]}</span>}
                  </td>
                  <td className="px-3 py-2 text-kampmax-text-secondary">{timeAgo(d.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {openId && <DeliveryDetail id={openId} storeName={list.data?.find((d) => d.id === openId)?.storeName ?? "—"} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function DeliveryDetail({ id, storeName, onClose }: { id: string; storeName: string; onClose: () => void }) {
  const { admin } = useAdminSession();
  const canMove = !!admin && canAdminPerform(admin, "delivery", "moveOrders");
  const detail = useAdminDelivery(id);
  const move = useDeliveryChange((v: { to: DeliveryStatus; reason?: FailureReason; note?: string }) => deliveryService.move(id, v.to, { reason: v.reason, note: v.note }));
  const [cancelling, setCancelling] = useState(false);
  const [failing, setFailing] = useState(false);
  const [failure, setFailure] = useState<FailureReason>("OTHER");
  const [failNote, setFailNote] = useState("");
  const d = detail.data;

  return (
    <Card title={d ? `Order ${d.orderNumber}${d.sequence > 1 ? ` · part ${d.sequence}` : ""}` : "Delivery"}>
      {detail.isPending ? (
        <LoadingSkeleton />
      ) : detail.isError || !d ? (
        <ErrorState onRetry={() => void detail.refetch()} />
      ) : (
        <div className="space-y-4 text-sm">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
            <Row label="Seller" value={storeName} />
            <Row label="Who delivers" value={METHOD_LABEL[d.method]} />
            <Row label="Pick up from" value={[d.pickupLabel, d.pickupAddress].filter(Boolean).join(" · ") || "—"} />
            <Row label="Deliver to" value={d.destinationAddress ?? "—"} />
            <Row label="Fee" value={d.method === "self_pickup" ? "—" : koboToNaira(Number(d.feeKobo))} />
            {d.failureReason && <Row label="Why it failed" value={`${FAILURE_LABEL[d.failureReason]}${d.failureNote ? `: ${d.failureNote}` : ""}`} />}
          </dl>

          {d.items.length > 0 && (
            <div>
              <p className="mb-1 font-medium">Items in this shipment</p>
              <ul className="list-inside list-disc text-kampmax-text-secondary">
                {d.items.map((i) => (
                  <li key={i.id}>
                    {i.quantity} × {i.productName}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <p className="mb-1 font-medium">History</p>
            <ul className="space-y-1 text-kampmax-text-secondary">
              {d.events.map((e) => (
                <li key={e.id}>
                  {STATUS_LABEL[e.toStatus]} · {e.actorType} · {timeAgo(e.createdAt)}
                  {e.note ? ` · ${e.note}` : ""}
                </li>
              ))}
            </ul>
          </div>

          <Problem message={move.isError ? messageOf(move.error) : null} />
          <div className="flex flex-wrap gap-2">
            {canMove &&
              d.actions.map((to) => (
                <button key={to} className={BUTTON_PLAIN} disabled={move.isPending} onClick={() => (to === "CANCELLED" ? setCancelling(true) : to === "FAILED" ? setFailing(true) : move.mutate({ to }))}>
                  {moveLabel(d.status, to)}
                </button>
              ))}
            <button className={BUTTON_PLAIN} onClick={onClose}>
              Close
            </button>
          </div>
          {canMove && d.actions.length === 0 && <p className="text-kampmax-text-secondary">No moves are available. The order may be unpaid or closed.</p>}

          {failing && (
            <div className="space-y-2 rounded-md border border-kampmax-border p-3">
              <select aria-label="Failure reason" className={INPUT} value={failure} onChange={(e) => setFailure(e.target.value as FailureReason)}>
                {(Object.keys(FAILURE_LABEL) as FailureReason[]).map((r) => (
                  <option key={r} value={r}>
                    {FAILURE_LABEL[r]}
                  </option>
                ))}
              </select>
              <input aria-label="Note (optional)" placeholder="Note (optional)" className={INPUT} value={failNote} onChange={(e) => setFailNote(e.target.value)} />
              <div className="flex gap-2">
                <button className={BUTTON_PLAIN} disabled={move.isPending} onClick={() => move.mutate({ to: "FAILED", reason: failure, note: failNote.trim() || undefined }, { onSuccess: () => setFailing(false) })}>
                  Mark failed
                </button>
                <button className={BUTTON_PLAIN} onClick={() => setFailing(false)}>
                  Back
                </button>
              </div>
            </div>
          )}

          <ConfirmDialog
            open={cancelling}
            tone="danger"
            title="Cancel this delivery?"
            message="This closes the delivery. Cancel the order itself if the buyer should be refunded."
            confirmLabel="Cancel delivery"
            reasonLabel="Why is it being cancelled?"
            loading={move.isPending}
            onCancel={() => setCancelling(false)}
            onConfirm={(note) => move.mutate({ to: "CANCELLED", note }, { onSettled: () => setCancelling(false) })}
          />
        </div>
      )}
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-kampmax-text-secondary">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
