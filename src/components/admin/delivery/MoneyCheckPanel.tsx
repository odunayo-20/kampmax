"use client";

import { useState } from "react";
import { koboToNaira, METHOD_LABEL } from "@/lib/admin/delivery";
import { useReconciliation } from "@/hooks/admin/use-admin-delivery";
import type { DeliveryMethod } from "@/types/delivery";
import { ErrorState } from "@/components/admin/ErrorState";
import { LoadingSkeleton } from "@/components/admin/LoadingSkeleton";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Card, INPUT } from "./fields";


const day = (d: Date) => d.toISOString().slice(0, 10);

/** Goods money and delivery money kept apart, and anything that does not add up. Reads only. */
export function MoneyCheckPanel() {
  const [from, setFrom] = useState(() => day(new Date(Date.now() - 30 * 86_400_000)));
  const [to, setTo] = useState(() => day(new Date()));
  // The end day is included: the report's end is exclusive, so ask for the next midnight.
  const end = new Date(`${to}T00:00:00.000Z`);
  end.setUTCDate(end.getUTCDate() + 1);
  const report = useReconciliation(new Date(`${from}T00:00:00.000Z`).toISOString(), end.toISOString());

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <input aria-label="From" type="date" className={`${INPUT} w-40`} value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        <span>to</span>
        <input aria-label="To" type="date" className={`${INPUT} w-40`} value={to} min={from} onChange={(e) => setTo(e.target.value)} />
      </div>

      {report.isPending ? (
        <LoadingSkeleton />
      ) : report.isError ? (
        <ErrorState onRetry={() => void report.refetch()} />
      ) : (
        <>
          <div className={`rounded-lg border p-4 ${report.data.ok ? "border-kampmax-success/40 bg-kampmax-success/5" : "border-kampmax-error/40 bg-kampmax-error/5"}`}>
            <p className="text-sm font-semibold">{report.data.ok ? "Everything adds up for these dates." : "Something does not add up. Look at the checks below."}</p>
          </div>

          <Card title="Money in and out" hint="Paid orders are split into goods and delivery when the payment is confirmed; refunds come off goods first.">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Figure label="Goods, net" value={koboToNaira(report.data.net.itemsKobo)} />
              <Figure label="Delivery, net" value={koboToNaira(report.data.net.deliveryKobo)} />
              <Figure label="Paid orders" value={String(report.data.paid.orders)} />
              <Figure label="Paid: goods" value={koboToNaira(report.data.paid.itemsKobo)} />
              <Figure label="Paid: delivery" value={koboToNaira(report.data.paid.deliveryKobo)} />
              <Figure label="Paid with credit" value={koboToNaira(report.data.paid.creditKobo)} />
              <Figure label="Refunded: goods" value={koboToNaira(report.data.refunded.itemsKobo)} />
              <Figure label="Refunded: delivery" value={koboToNaira(report.data.refunded.deliveryKobo)} />
              <Figure label="Refunded as cash" value={koboToNaira(report.data.refunded.cashKobo)} />
            </div>
          </Card>

          <Card title="Delivery money by who delivered">
            {report.data.deliveryByMethod.length === 0 ? (
              <p className="text-sm text-kampmax-text-secondary">No paid orders in these dates.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <tbody>
                  {report.data.deliveryByMethod.map((m) => (
                    <tr key={m.method} className="border-t border-kampmax-border first:border-0">
                      <td className="py-2">{METHOD_LABEL[m.method as DeliveryMethod] ?? "No delivery"}</td>
                      <td className="py-2 text-kampmax-text-secondary">{m.orders} orders</td>
                      <td className="py-2 text-right font-medium">{koboToNaira(m.deliveryKobo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <Card title="Checks">
            <ul className="divide-y divide-kampmax-border">
              {report.data.checks.map((c) => (
                <li key={c.code} className="py-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-sm">{c.title}</span>
                    <StatusBadge variant={c.count === 0 ? "success" : "error"} label={c.count === 0 ? "Clear" : `${c.count} found`} />
                  </div>
                  {c.count > 0 && <p className="mt-1 break-all text-xs text-kampmax-text-secondary">Start with: {c.sample.join(", ")}</p>}
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-kampmax-border p-3">
      <p className="text-xs text-kampmax-text-secondary">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}
