"use client";

import { useState } from "react";
import { useAdminSession } from "@/lib/admin/admin-auth-context";
import { canAdminPerform } from "@/lib/admin/permissions";
import { BEARER_LABEL, SPLIT_REASON_LABEL, koboToNaira, nairaToKobo } from "@/lib/admin/delivery";
import { useAdminSplits, useDeliveryChange } from "@/hooks/admin/use-admin-delivery";
import { deliveryService } from "@/services/admin/delivery.api";
import { timeAgo } from "@/lib/utils";
import type { CostBearer, SplitRequestRow, SplitStatus } from "@/types/delivery";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { LoadingSkeleton } from "@/components/admin/LoadingSkeleton";
import { StatusBadge, type BadgeVariant } from "@/components/admin/StatusBadge";
import { BUTTON_PLAIN, BUTTON_PRIMARY, Card, Field, INPUT, Problem, TextField, messageOf } from "./fields";

const TABS: { value: SplitStatus | ""; label: string }[] = [
  { value: "REQUESTED", label: "Waiting for you" },
  { value: "APPROVED", label: "Waiting for the buyer" },
  { value: "APPLIED", label: "Done" },
  { value: "", label: "All" },
];

const VARIANT: Record<SplitStatus, BadgeVariant> = { REQUESTED: "warning", APPROVED: "info", APPLIED: "success", REJECTED: "error", CANCELLED: "neutral" };
const LABEL: Record<SplitStatus, string> = { REQUESTED: "Requested", APPROVED: "Waiting for buyer", APPLIED: "Done", REJECTED: "Declined", CANCELLED: "Cancelled" };

/** Requests to send one order in parts. Approving decides who pays for the extra shipment; the buyer must say yes to any charge. */
export function SplitsPanel() {
  const [tab, setTab] = useState<SplitStatus | "">("REQUESTED");
  const list = useAdminSplits(tab || undefined);
  const [picked, setPicked] = useState<SplitRequestRow | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.label} className={`${BUTTON_PLAIN} ${tab === t.value ? "border-kampmax-blue text-kampmax-blue" : ""}`} onClick={() => { setTab(t.value); setPicked(null); }}>
            {t.label}
          </button>
        ))}
      </div>

      {list.isPending ? (
        <LoadingSkeleton />
      ) : list.isError ? (
        <ErrorState onRetry={() => void list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyState title="Nothing here" message="Sellers can ask to send an order in parts, and you can too. Requests show up in this list." />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-kampmax-border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-kampmax-muted/50 text-xs text-kampmax-text-secondary">
              <tr>
                <th className="px-3 py-2">Order</th>
                <th className="px-3 py-2">Seller</th>
                <th className="px-3 py-2">Why</th>
                <th className="px-3 py-2">Parts</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Asked</th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((r) => (
                <tr key={r.id} className="cursor-pointer border-t border-kampmax-border hover:bg-kampmax-muted/40" onClick={() => setPicked(picked?.id === r.id ? null : r)}>
                  <td className="px-3 py-2 font-medium">{r.orderNumber}</td>
                  <td className="px-3 py-2">{r.storeName ?? "—"}</td>
                  <td className="px-3 py-2">{SPLIT_REASON_LABEL[r.reason] ?? r.reason}</td>
                  <td className="px-3 py-2">{r.plan.shipments.length}</td>
                  <td className="px-3 py-2">
                    <StatusBadge variant={VARIANT[r.status]} label={LABEL[r.status]} />
                  </td>
                  <td className="px-3 py-2 text-kampmax-text-secondary">{timeAgo(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {picked && <SplitDetail key={picked.id} request={picked} onDone={() => setPicked(null)} />}
    </div>
  );
}

function SplitDetail({ request: r, onDone }: { request: SplitRequestRow; onDone: () => void }) {
  const { admin } = useAdminSession();
  const canDecide = !!admin && canAdminPerform(admin, "delivery", "moveOrders");
  const [bearer, setBearer] = useState<CostBearer>(r.bearer);
  const [fee, setFee] = useState(String(r.extraFeeKobo / 100));
  const [note, setNote] = useState("");
  const [declining, setDeclining] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const approve = useDeliveryChange((body: { bearer: CostBearer; extraFeeKobo: number; note?: string }) => deliveryService.approveSplit(r.id, body));
  const reject = useDeliveryChange((why: string) => deliveryService.rejectSplit(r.id, why));

  const feeKobo = nairaToKobo(fee);
  const studentPays = bearer === "student" && (feeKobo ?? 0) > 0;
  const open = r.status === "REQUESTED";

  async function submit() {
    setMessage(null);
    if (feeKobo == null) {
      setMessage("Enter the extra delivery charge in naira, e.g. 500. Use 0 for none.");
      return;
    }
    try {
      await approve.mutateAsync({ bearer, extraFeeKobo: feeKobo, note: note.trim() || undefined });
      onDone();
    } catch (err) {
      setMessage(messageOf(err));
    }
  }

  return (
    <Card title={`Order ${r.orderNumber}`}>
      <div className="space-y-3 text-sm">
        <p>
          <strong>{r.requestedByType === "admin" ? "Kampmax" : (r.storeName ?? "The seller")}</strong> wants to send this in {r.plan.shipments.length} parts: {SPLIT_REASON_LABEL[r.reason] ?? r.reason}.
        </p>
        <ul className="list-inside list-disc text-kampmax-text-secondary">
          {r.plan.shipments.map((s, i) => (
            <li key={i}>
              Part {i + 1}: {s.orderItemIds.length} {s.orderItemIds.length === 1 ? "item" : "items"}
            </li>
          ))}
        </ul>
        {r.note && <p className="rounded-md bg-kampmax-muted/50 p-2">“{r.note}”</p>}
        {!open && (
          <p className="text-kampmax-text-secondary">
            {BEARER_LABEL[r.bearer]}
            {r.extraFeeKobo > 0 ? ` · extra ${koboToNaira(r.extraFeeKobo)}` : ""}
            {r.decisionNote ? ` · ${r.decisionNote}` : ""}
          </p>
        )}

        {open && canDecide && (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field id="sp-bearer" label="Who pays for the extra shipment" hint="Seller and Kampmax cost the buyer nothing.">
                <select id="sp-bearer" className={INPUT} value={bearer} onChange={(e) => setBearer(e.target.value as CostBearer)}>
                  {(Object.keys(BEARER_LABEL) as CostBearer[]).map((b) => (
                    <option key={b} value={b}>
                      {BEARER_LABEL[b]}
                    </option>
                  ))}
                </select>
              </Field>
              <TextField id="sp-fee" label="Extra delivery charge (₦)" inputMode="decimal" value={fee} onChange={setFee} hint="Only the buyer can be charged, and only if they accept." />
            </div>
            <TextField id="sp-note" label="Note (optional)" value={note} onChange={setNote} />
            {studentPays && <p className="text-amber-700">The buyer will be asked to accept {koboToNaira(feeKobo ?? 0)} before they can pay. Nothing is charged without their yes.</p>}
            <Problem message={message ?? (reject.isError ? messageOf(reject.error) : null)} />
            <div className="flex flex-wrap gap-2">
              <button className={BUTTON_PRIMARY} disabled={approve.isPending} onClick={() => void submit()}>
                {studentPays ? "Approve and ask the buyer" : "Approve"}
              </button>
              <button className={BUTTON_PLAIN} onClick={() => setDeclining(true)}>
                Decline
              </button>
              <button className={BUTTON_PLAIN} onClick={onDone}>
                Close
              </button>
            </div>
          </>
        )}
        {(!open || !canDecide) && (
          <button className={BUTTON_PLAIN} onClick={onDone}>
            Close
          </button>
        )}

        <ConfirmDialog
          open={declining}
          tone="danger"
          title="Decline this request?"
          message="The seller is told and the order stays as one delivery."
          confirmLabel="Decline"
          reasonLabel="Why is it declined?"
          loading={reject.isPending}
          onCancel={() => setDeclining(false)}
          onConfirm={(why) => reject.mutate(why, { onSuccess: onDone, onSettled: () => setDeclining(false) })}
        />
      </div>
    </Card>
  );
}
