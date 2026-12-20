"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { useCart } from "@/lib/cart-context";
import { getRefusalMessage } from "@/lib/error-messages";
import { verifyPaymentApi } from "@/services/checkout";
import { cancelUnpaidOrders, fetchOrderById } from "@/services/orders";

type Phase =
  | { kind: "verifying" }
  | { kind: "success"; orderId: string }
  | { kind: "pending"; orderId: string }
  | { kind: "failed"; message: string; orderId?: string };

/**
 * Paystack redirects here with ?reference=…&trxref=…. The payment is verified
 * with the backend (which asks Paystack — the URL is never trusted), and only
 * then is the cart cleared and the order shown.
 */
function CheckoutCallback() {
  const router = useRouter();
  const params = useSearchParams();
  const { clearCart } = useCart();
  const [result, setPhase] = useState<Phase>({ kind: "verifying" });
  const started = useRef(false);

  const reference = params.get("reference") || params.get("trxref") || "";

  const phase: Phase = reference ? result : { kind: "failed", message: "Missing payment reference." };

  useEffect(() => {
    if (!reference || started.current) return;
    started.current = true;

    void verifyPaymentApi(reference, true).then(async ({ data, error }) => {
      if (!data) {
        setPhase({ kind: "failed", message: error ? getRefusalMessage(error) : "We couldn't verify your payment." });
        return;
      }
      const { data: order } = await fetchOrderById(data.orderId);
      if (data.status === "SUCCESS") {
        if (order && !order.payOnDelivery) clearCart();
        setPhase({ kind: "success", orderId: data.orderId });
        setTimeout(() => router.replace(`/orders/${data.orderId}`), 1500);
      } else if (data.status === "PENDING") {
        setPhase({ kind: "pending", orderId: data.orderId });
      } else {
        if (!order || order.payOnDelivery) {
          setPhase({ kind: "failed", orderId: data.orderId, message: "Payment was not completed. Open your order to check its status and try again." });
          return;
        }
        // The payment did not go through, so neither does the order. The cart
        // was never emptied (that happens on payment success), so just cancel.
        void cancelUnpaidOrders(data.orderIds?.length ? data.orderIds : [data.orderId]).then(() =>
          setPhase({ kind: "failed", message: "Payment was not completed. Your order was not placed and you have not been charged. Your items are still in your cart." })
        );
      }
    });
  }, [reference, clearCart, router]);

  return (
    <PageContainer>
      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-20 text-center">
        {phase.kind === "verifying" && (
          <>
            <Loader2 className="h-10 w-10 animate-spin text-kampmax-blue" />
            <p className="text-sm font-medium text-kampmax-text">Confirming your payment…</p>
          </>
        )}
        {phase.kind === "success" && (
          <>
            <CheckCircle2 className="h-10 w-10 text-kampmax-success" />
            <p className="text-sm font-semibold text-kampmax-text">Payment successful</p>
            <p className="text-xs text-kampmax-text-secondary">Taking you to your order…</p>
          </>
        )}
        {phase.kind === "pending" && (
          <>
            <Loader2 className="h-10 w-10 text-kampmax-gold" />
            <p className="text-sm font-semibold text-kampmax-text">Payment still processing</p>
            <button type="button" onClick={() => router.replace(`/orders/${phase.orderId}`)} className="text-sm font-medium text-kampmax-blue">
              View order
            </button>
          </>
        )}
        {phase.kind === "failed" && (
          <>
            <XCircle className="h-10 w-10 text-kampmax-error" />
            <p className="text-sm font-semibold text-kampmax-text">{phase.message}</p>
            <button type="button" onClick={() => router.replace(phase.orderId ? `/orders/${phase.orderId}` : "/checkout")} className="text-sm font-medium text-kampmax-blue">
              {phase.orderId ? "View order" : "Back to checkout"}
            </button>
          </>
        )}
      </div>
    </PageContainer>
  );
}

export default function CheckoutCallbackPage() {
  return (
    <Suspense>
      <CheckoutCallback />
    </Suspense>
  );
}
