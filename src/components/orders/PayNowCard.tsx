"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/atoms/Button";
import { reasonOf } from "@/components/orders/ShipmentsCard";
import { payOrdersWithWallet, startPaystackPayment } from "@/services/checkout";

/**
 * Pay for an order that was placed but not paid, because a fee or a second-shipment charge needed a yes first. The
 * server refuses while an answer is still owed; its reason is shown as it is.
 */
export function PayNowCard({ orderId, onPaid }: { orderId: string; onPaid: () => void }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<"card" | "wallet" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function byCard() {
    setBusy("card");
    setError(null);
    const { data: url, error: err } = await startPaystackPayment([orderId], `${window.location.origin}/checkout/callback`);
    if (err || !url) {
      setBusy(null);
      setError(reasonOf(err, "We couldn't start the payment. Try again."));
      return;
    }
    window.location.assign(url);
  }

  async function fromWallet() {
    setBusy("wallet");
    setError(null);
    const { data, error: err } = await payOrdersWithWallet([orderId]);
    setBusy(null);
    if (err || !data) {
      setError(reasonOf(err, "The wallet payment didn't go through."));
      return;
    }
    void queryClient.invalidateQueries({ queryKey: ["wallet"] });
    onPaid();
  }

  return (
    <section className="bg-white rounded-xl border border-kampmax-border p-4 space-y-3" aria-label="Pay for this order">
      <p className="text-sm font-semibold text-kampmax-text">This order is waiting for payment</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy !== null} onClick={() => void byCard()}>
          Pay now by card
        </Button>
        <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void fromWallet()}>
          Pay from wallet
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-kampmax-error">
          {error}
        </p>
      )}
    </section>
  );
}
