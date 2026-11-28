"use client";

import { useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import { Button } from "@/components/ui";
import { useRequestPayout } from "@/hooks/use-vendor-financials";
import { getRefusalMessage } from "@/lib/error-messages";
import { formatNaira } from "@/lib/utils";
import { PAYOUT_SENT_NOTE, payoutAmountProblem, type PayoutLimits } from "@/lib/vendor-payouts";
import type { VendorPayoutAccount } from "@/types/vendor-financials";

const newKey = () => `payout-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

/**
 * The one payout form, used by Financials and Payouts. The limits are the server's, there is no fee (the backend
 * sends exactly the amount), and one key is kept for the whole request so a retry after a network hiccup can never
 * pay out twice.
 */
export function PayoutDialog({
  isOpen,
  onClose,
  account,
  available,
  limits,
}: {
  isOpen: boolean;
  onClose: () => void;
  account: VendorPayoutAccount;
  available: number;
  limits: PayoutLimits;
}) {
  const request = useRequestPayout();
  const [amountText, setAmountText] = useState(available > 0 ? String(Math.min(available, limits.maxPayout)) : "");
  const [key, setKey] = useState(newKey);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<number | null>(null);

  if (!isOpen) return null;

  const amount = Number(amountText.replace(/[^\d.]/g, "")) || 0;
  const problem = payoutAmountProblem(amount, available, limits);

  const close = () => {
    setError(null);
    setSent(null);
    setKey(newKey());
    onClose();
  };

  async function send() {
    if (problem) return;
    setError(null);
    try {
      const res = await request.mutateAsync({ amount, idempotencyKey: key, confirmed: true });
      if (res.ok && res.payout) setSent(res.payout.amount);
      else setError(res.error ?? "That didn't go through. Check your connection and try again.");
    } catch (e) {
      setError(getRefusalMessage(e));
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="payout-title">
      <div className="w-full max-w-md rounded-xl bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 id="payout-title" className="text-base font-bold text-kampmax-text">
            {sent !== null ? "Payout requested" : "Request a payout"}
          </h2>
          <button type="button" onClick={close} aria-label="Close" className="rounded-md p-1 text-kampmax-text-secondary hover:bg-kampmax-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        {sent !== null ? (
          <div className="mt-4 space-y-3 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-success-600" aria-hidden />
            <p className="text-sm text-kampmax-text">
              {formatNaira(sent)} is on its way to {account.bankName} {account.maskedAccountNumber}. {PAYOUT_SENT_NOTE}
            </p>
            <Button onClick={close} className="w-full">Done</Button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-kampmax-text-secondary">Available to withdraw: <strong className="text-kampmax-text">{formatNaira(available)}</strong></p>
            <label className="block text-sm font-medium text-kampmax-text">
              Amount (₦)
              <input
                inputMode="decimal"
                value={amountText}
                onChange={(e) => { setAmountText(e.target.value); setError(null); }}
                className="mt-1 h-10 w-full rounded-lg border border-kampmax-border px-3 text-sm"
              />
            </label>
            <p className="text-xs text-kampmax-text-secondary">
              Minimum {formatNaira(limits.minPayout)} · Maximum {formatNaira(limits.maxPayout)} · No fee
            </p>
            <dl className="space-y-1 rounded-lg bg-kampmax-muted/50 p-3 text-sm">
              <div className="flex justify-between"><dt className="text-kampmax-text-secondary">To</dt><dd className="font-medium text-kampmax-text">{account.bankName} · {account.maskedAccountNumber}</dd></div>
              <div className="flex justify-between"><dt className="text-kampmax-text-secondary">Fee</dt><dd className="font-medium text-kampmax-text">None</dd></div>
              <div className="flex justify-between"><dt className="text-kampmax-text-secondary">You receive</dt><dd className="font-bold text-kampmax-text">{formatNaira(amount)}</dd></div>
            </dl>
            {(error || (amountText && problem)) && <p role="alert" className="text-xs text-error-600">{error ?? problem}</p>}
            <div className="flex gap-2">
              <Button variant="outline" onClick={close} className="flex-1">Cancel</Button>
              <Button onClick={send} disabled={!!problem || request.isPending} className="flex-1">
                {request.isPending ? "Sending…" : `Withdraw ${amount > 0 ? formatNaira(amount) : ""}`}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
