"use client";

import { buyAgainSummary } from "@/lib/buy-again";
import { use, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  MapPin,
  Package,
  Truck,
  MessageCircle,
  AlertTriangle,
  LifeBuoy,
  Loader2,
  ShieldAlert,
  CheckCircle,
} from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { Breadcrumbs, BreadcrumbItem } from "@/components/layout/Breadcrumbs";
import { Button } from "@/components/atoms/Button";
import { OrderStatusBadge } from "@/components/atoms/Badge";
import { OrderTimeline } from "@/components/orders/OrderTimeline";
import { MoneyTimeline } from "@/components/trust/MoneyTimeline";
import { HelpAndDisputeCard } from "@/components/trust/HelpAndDisputeCard";
import { orderMoneyTimeline } from "@/components/trust/money-steps";
import { OrderItems } from "@/components/orders/OrderItems";
import { OrderFees } from "@/components/orders/OrderFees";
import { OrderActions } from "@/components/orders/OrderActions";
import { ShipmentsCard } from "@/components/orders/ShipmentsCard";
import { PayNowCard } from "@/components/orders/PayNowCard";
import { useOrderShipments } from "@/hooks/use-order-shipments";
import { OrderReviewModal } from "@/components/orders/OrderReviewModal";
import { BuyerReturnCard } from "@/components/orders/BuyerReturnCard";
import { CampusPickupPinCard } from "@/components/orders/CampusPickupPinCard";
import { OrderProgressStepper } from "@/components/orders/OrderProgressStepper";
import { OpenDisputeModal } from "@/components/orders/OpenDisputeModal";
import { ConfirmEscrowReleaseModal } from "@/components/orders/ConfirmEscrowReleaseModal";
import {
  getOrderById,
  fetchOrderById,
  cancelOrderApi,
  confirmOrderReceiptApi,
  openOrderDisputeApi,
} from "@/services/orders";
import { createReview } from "@/services/reviews";
import { getVendorById } from "@/services/users";
import { openVendorConversation } from "@/services/messages-api";
import { useAuth } from "@/lib/auth-context";
import { useCart } from "@/lib/cart-context";
import { useMyReviewedTargets, reviewedKey } from "@/hooks/use-target-reviews";
import { Order } from "@/types";
import { formatDate } from "@/lib/utils";
import { nextStepText } from "@/lib/buyer-orders";

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const { buyAgain } = useCart();
  const { data: reviewedTargets } = useMyReviewedTargets();

  const [order, setOrder] = useState<Order | null>(() => getOrderById(id) || null);
  const [buyAgainNote, setBuyAgainNote] = useState<{ title: string; text: string; goToCart: boolean } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCancelling, setIsCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [isCancelled, setIsCancelled] = useState(false);

  // Dispute & Release Modals State
  const [disputeModalOpen, setDisputeModalOpen] = useState(false);
  const [releaseModalOpen, setReleaseModalOpen] = useState(false);
  const [escrowReleased, setEscrowReleased] = useState(false);

  // Customer Review Modal State
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewInitialTarget, setReviewInitialTarget] = useState<{
    type: "vendor" | "product";
    id: string;
    name?: string;
  } | undefined>(undefined);
  const [hasReviewedVendor, setHasReviewedVendor] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetchOrderById(id).then(({ data }) => {
      if (mounted) {
        if (data) setOrder(data);
        setIsLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, [id]);

  const shipmentOrderId = order ? order.backendId ?? order.id : undefined;
  const shipments = useOrderShipments(shipmentOrderId, order?.purchaseId);

  const vendor = order ? getVendorById(order.vendorId) : undefined;
  // The order carries the store's name; the cached vendor list only adds a rating when it has the store.
  const vendorName = vendor?.storeName || order?.vendorName || "Vendor";

  if (isLoading && !order) {
    return (
      <PageContainer>
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <Loader2 className="w-8 h-8 animate-spin text-kampmax-blue mb-3" />
          <p className="text-sm text-kampmax-text-secondary">Loading order details…</p>
        </div>
      </PageContainer>
    );
  }

  if (!order) {
    return (
      <PageContainer>
        <div className="flex items-center gap-3 mb-4">
          <button
            onClick={() => router.back()}
            className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-kampmax-muted transition-colors"
          >
            <ArrowLeft className="h-5 w-5 text-kampmax-text" />
          </button>
          <h1 className="text-xl font-bold text-kampmax-text">We couldn&apos;t find this order</h1>
        </div>
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-16 h-16 rounded-full bg-kampmax-muted flex items-center justify-center mb-4">
            <Package className="w-8 h-8 text-kampmax-text-secondary/40" />
          </div>
          <h2 className="text-base font-semibold text-kampmax-text mb-1">
            Order not found
          </h2>
          <p className="text-sm text-kampmax-text-secondary max-w-xs mb-5">
            Order #{id} doesn&apos;t exist or may have been removed.
          </p>
          <Button
            onClick={() => router.push("/orders")}
            className="bg-kampmax-navy text-white hover:bg-kampmax-navy/90"
          >
            View All Orders
          </Button>
        </div>
      </PageContainer>
    );
  }

  const currentStatus = isCancelled
    ? ("cancelled" as const)
    : escrowReleased
    ? ("delivered" as const)
    : order.status;

  const displayOrder = {
    ...order,
    status: currentStatus,
  };

  const nextStep = nextStepText(currentStatus);

  // Report a problem before hand-over; after delivery, a refund request takes its place.
  const canReport =
    !displayOrder.dispute &&
    !displayOrder.settled &&
    currentStatus !== "cancelled" &&
    currentStatus !== "placed" &&
    currentStatus !== "delivered";

  function handleCancel() {
    setShowCancelModal(true);
  }

  async function confirmCancel() {
    setIsCancelling(true);
    setActionError(null);
    const { error } = await cancelOrderApi(order!.id);
    setIsCancelling(false);
    if (error) {
      // The backend refused (e.g. the order is already paid); don't pretend.
      setActionError(error.message || "Couldn't cancel this order.");
      setShowCancelModal(false);
      return;
    }
    setIsCancelled(true);
    setShowCancelModal(false);
  }

  // As on mobile: each item goes back at today's price, and anything that can't be added is named.
  async function handleReorder() {
    if (!order) return;
    const result = await buyAgain(
      order.items.map((item) => ({
        product: item.product,
        quantity: item.quantity,
        title: item.product.title,
        variations: item.selectedVariation
          ? [{ name: item.selectedVariation.name, option: item.selectedVariation.option }]
          : item.selectedVariants
          ? Object.entries(item.selectedVariants).map(([name, option]) => ({ name, option }))
          : undefined,
      }))
    );
    if (result.failed.length === 0) return router.push("/cart");
    setBuyAgainNote(buyAgainSummary(result));
  }

  function handleReview() {
    if (!order) return;
    setReviewInitialTarget({
      type: "vendor",
      id: order.vendorId,
      name: vendorName,
    });
    setReviewModalOpen(true);
  }

  function handleReviewProduct(productId: string, productTitle: string) {
    if (!order) return;
    setReviewInitialTarget({
      type: "product",
      id: productId,
      name: productTitle,
    });
    setReviewModalOpen(true);
  }

  async function handleContactVendor() {
    if (!order) return;

    const params = new URLSearchParams();
    params.set("orderId", order.id);
    params.set("orderTotal", String(order.total));
    if (order.items[0]?.product?.title) {
      params.set("productTitle", order.items[0].product.title);
    }

    try {
      const conversationId = await openVendorConversation(order.vendorId);
      router.push(`/chat/${conversationId}?${params.toString()}`);
    } catch {
      router.push(`/chat?${params.toString()}`);
    }
  }

  /** Files the dispute on the server; the page only shows a dispute once the server has one. */
  async function handleDisputeSubmit(
    reason: string,
    statement: string
  ): Promise<{ ok: boolean; message?: string }> {
    const { data, error } = await openOrderDisputeApi(order!.backendId ?? order!.id, reason, statement);
    if (error || !data) {
      return { ok: false, message: error?.message || "We couldn't file your dispute. Nothing was changed." };
    }
    setOrder(data);
    return { ok: true };
  }

  async function handleEscrowConfirm(
    rating: number
  ): Promise<{ ok: boolean; message?: string; reviewNote?: string }> {
    const { data, error } = await confirmOrderReceiptApi(order!.id);
    if (error || !data) {
      return {
        ok: false,
        message: error?.message || "Couldn't confirm receipt. Check your connection and try again.",
      };
    }
    setOrder(data);
    setEscrowReleased(true);

    // Save the star rating as a real vendor review. Receipt is already
    // confirmed, so a review problem is reported but never undoes it.
    const { error: reviewError } = await createReview({
      targetType: "VENDOR",
      targetId: data.vendorId,
      rating,
    });
    if (reviewError) {
      const alreadyReviewed = /already reviewed/i.test(reviewError.message ?? "");
      return {
        ok: true,
        reviewNote: alreadyReviewed
          ? "You've already rated this seller, so your rating wasn't added again."
          : "Your receipt is confirmed, but we couldn't save your rating.",
      };
    }
    return {
      ok: true,
      reviewNote: "Your rating was submitted and will appear once it's approved.",
    };
  }

  const breadcrumbs: BreadcrumbItem[] = [
    { label: "Orders", href: "/orders" },
    { label: `#${order.id}` },
  ];

  return (
    <PageContainer>
      <div className="space-y-4">
        {/* Breadcrumbs */}
        <Breadcrumbs items={breadcrumbs} />

        {/* Header */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-kampmax-muted transition-colors"
          >
            <ArrowLeft className="h-5 w-5 text-kampmax-text" />
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-kampmax-text">
                #{order.id}
              </h1>
              <OrderStatusBadge status={currentStatus} />
            </div>
            <p className="text-xs text-kampmax-text-secondary mt-0.5">
              Placed {formatDate(new Date(order.createdAt))}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {canReport && (
              <button
                onClick={() => setDisputeModalOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-error-50 hover:bg-error-100 text-error-700 border border-error-200 text-xs font-semibold transition-colors"
              >
                <ShieldAlert className="w-3.5 h-3.5" /> Report a problem
              </button>
            )}

            {/* Receipt can only be confirmed once the seller has shipped it. */}
            {currentStatus === "out_for_delivery" && (
              <button
                onClick={() => setReleaseModalOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <CheckCircle className="w-3.5 h-3.5" /> I received my order
              </button>
            )}
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-error-50 border border-error-200 text-error-700 text-xs flex items-start justify-between gap-3"
          >
            <span>{actionError}</span>
            <button
              onClick={() => setActionError(null)}
              className="font-semibold shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Dispute state comes from the server, never from a local guess */}
        {displayOrder.dispute && !displayOrder.returnRequest && (
          <div role="status" className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
            <div className="flex items-center gap-2 font-bold text-amber-800">
              <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden />
              <span>
                {displayOrder.dispute.resolvedAt
                  ? "Dispute reviewed"
                  : "Dispute open. The seller's payout is on hold"}
              </span>
            </div>
            <p className="text-[11px] text-amber-700">
              {displayOrder.dispute.resolvedAt
                ? <>Outcome: <strong>{displayOrder.dispute.resolution || "Closed by Kampmax Trust & Safety"}</strong>.</>
                : <>Reason: <strong>{displayOrder.dispute.reason?.split("\n")[0]}</strong>. Kampmax Trust &amp; Safety is reviewing it and you will be notified of the outcome.</>}
            </p>
          </div>
        )}

        {/* Order Progress Stepper */}
        <OrderProgressStepper status={currentStatus} />
        {nextStep && <p className="text-sm text-kampmax-text-secondary">{nextStep}</p>}

        {/* Refund or return after delivery */}
        <BuyerReturnCard order={displayOrder} onChange={setOrder} />

        {/* Where the money is, in plain words */}
        <MoneyTimeline model={orderMoneyTimeline(displayOrder)} />

        {/* Campus Pickup PIN & QR Verification Card */}
        {currentStatus !== "cancelled" && currentStatus !== "delivered" && (
          <CampusPickupPinCard order={displayOrder} />
        )}

        {/* Cancelled notice */}
        {currentStatus === "cancelled" && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-kampmax-error/5 border border-kampmax-error/20">
            <AlertTriangle className="w-4 h-4 text-kampmax-error shrink-0 mt-0.5" />
            <div>
              <p className="text-xs text-kampmax-error font-medium">
                This order has been cancelled
              </p>
              {order.cancelReason && (
                <p className="text-[11px] text-kampmax-error/80 mt-0.5">
                  Reason: {order.cancelReason}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Order Items */}
        <OrderItems
          items={order.items}
          canReview={currentStatus === "delivered"}
          onReviewItem={handleReviewProduct}
          isItemReviewed={(productId) =>
            Boolean(reviewedTargets?.has(reviewedKey("product", productId)))
          }
        />

        {displayOrder.payOnDelivery && displayOrder.paymentStatus === "pending" && currentStatus !== "cancelled" && (
          <p className="rounded-xl bg-kampmax-blue/10 p-4 text-sm">
            <strong>Pay on Delivery</strong> Pay through Kampmax before collecting this order.
            Payment is due within 48 hours of placing the order. Do not give cash to the seller or rider.
          </p>
        )}
        {/* Shipments, and the questions that hold up payment */}
        {shipmentOrderId && <ShipmentsCard orderId={shipmentOrderId} data={shipments} />}
        {shipmentOrderId &&
          currentStatus !== "cancelled" &&
          displayOrder.paymentStatus === "pending" &&
          !shipments.feeApproval &&
          !shipments.split && (
            <PayNowCard
              orderId={shipmentOrderId}
              onPaid={() => void fetchOrderById(id).then(({ data }) => data && setOrder(data))}
            />
          )}

        {/* Delivery / Pickup Info */}
        <div className="bg-white rounded-xl border border-kampmax-border p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-kampmax-navy" />
            <span className="text-xs font-semibold text-kampmax-text uppercase tracking-wide">
              Delivery
            </span>
          </div>

          {order.deliveryAddress && (
            <p className="flex items-center gap-1.5 text-xs text-kampmax-text-secondary">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>{order.deliveryAddress}</span>
            </p>
          )}
        </div>

        {/* Vendor Card */}
        {order.vendorId && (
          <div className="bg-white rounded-xl border border-kampmax-border p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-kampmax-muted flex items-center justify-center font-bold text-xs text-kampmax-navy">
                  {vendorName.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-kampmax-text">
                    {vendorName}
                  </h4>
                  <p className="text-[11px] text-kampmax-text-secondary">
                    {vendor?.rating ? `★ ${vendor.rating}` : "Questions about this order? Ask the seller."}
                  </p>
                </div>
              </div>
              <button
                onClick={handleContactVendor}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-kampmax-navy bg-kampmax-muted hover:bg-kampmax-border rounded-lg transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Message
              </button>
            </div>
          </div>
        )}

        {/* Timeline */}
        <OrderTimeline
          timeline={displayOrder.timeline}
          currentStatus={displayOrder.status}
        />

        {/* Fees */}
        <OrderFees
          subtotal={displayOrder.subtotal}
          deliveryFee={displayOrder.deliveryFee}
          discountAmount={displayOrder.discountAmount}
          total={displayOrder.total}
          paymentStatus={displayOrder.paymentStatus}
        />

        {/* One clear way to get help or report a problem */}
        <HelpAndDisputeCard
          context="order"
          reference={displayOrder.id}
          showDispute={canReport}
        />

        {buyAgainNote && (
          <div role="status" className="rounded-xl border border-warning-200 bg-warning-50 p-4 text-sm">
            <p className="font-semibold text-kampmax-text">{buyAgainNote.title}</p>
            {buyAgainNote.text && <p className="mt-1 whitespace-pre-line text-kampmax-text-secondary">{buyAgainNote.text}</p>}
            <div className="mt-3 flex gap-2">
              {buyAgainNote.goToCart && <Button size="sm" onClick={() => router.push("/cart")}>Go to cart</Button>}
              <Button size="sm" variant="outline" onClick={() => setBuyAgainNote(null)}>{buyAgainNote.goToCart ? "Stay here" : "OK"}</Button>
            </div>
          </div>
        )}

        {/* Actions */}
        <OrderActions
          order={displayOrder}
          onCancel={handleCancel}
          onReorder={() => void handleReorder()}
          onReview={handleReview}
          onContactVendor={handleContactVendor}
          isReviewed={Boolean(
            hasReviewedVendor ||
              (order && reviewedTargets?.has(reviewedKey("vendor", order.vendorId)))
          )}
        />

        {/* Back button */}
        <Button
          onClick={() => router.push("/orders")}
          variant="outline"
          className="w-full border-kampmax-border"
        >
          Back to Orders
        </Button>
      </div>

      {/* Customer Review Modal */}
      <OrderReviewModal
        order={displayOrder}
        isOpen={reviewModalOpen}
        vendorName={vendorName}
        initialTarget={reviewInitialTarget}
        onClose={() => setReviewModalOpen(false)}
        onSuccess={(type) => {
          if (type === "vendor") setHasReviewedVendor(true);
        }}
      />

      {/* Dispute Modal */}
      <OpenDisputeModal
        order={displayOrder}
        isOpen={disputeModalOpen}
        onClose={() => setDisputeModalOpen(false)}
        onSubmitDispute={handleDisputeSubmit}
      />

      {/* Escrow Release Modal */}
      <ConfirmEscrowReleaseModal
        order={displayOrder}
        isOpen={releaseModalOpen}
        onClose={() => setReleaseModalOpen(false)}
        onConfirmRelease={handleEscrowConfirm}
      />

      {/* Cancel Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setShowCancelModal(false)}
          />
          <div className="relative bg-white rounded-2xl p-5 w-full max-w-sm space-y-4">
            <h3 className="text-base font-semibold text-kampmax-text">
              Cancel order
            </h3>
            <p className="text-sm text-kampmax-text-secondary">
              Are you sure you want to cancel order #{order.id}? This cannot be
              undone.{" "}
              {order.status === "confirmed"
                ? "The full amount goes back to your Kampmax wallet."
                : "You have not been charged."}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowCancelModal(false)}
                disabled={isCancelling}
                className="flex-1 h-10 text-sm font-medium border border-kampmax-border rounded-lg hover:bg-kampmax-muted transition-colors"
              >
                Keep Order
              </button>
              <button
                onClick={confirmCancel}
                disabled={isCancelling}
                className="flex-1 h-10 text-sm font-medium bg-kampmax-error text-white rounded-lg hover:bg-kampmax-error/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-1.5"
              >
                {isCancelling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Cancel order</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
