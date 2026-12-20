"use client";

import { restriction } from "@/lib/fulfillment";
import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { fetchMyCreditOffer } from "@/services/wallet";
import { creditToUse, orderCity } from "@/lib/referral-credit";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchMyWalletBalance } from "@/services/wallet";
import { useAddresses, useCreateAddress, useDeleteAddress, useUpdateAddress } from "@/hooks/use-addresses";
import { useEnsureVendors } from "@/hooks/use-vendor-cache";
import { useCart } from "@/lib/cart-context";
import { useAuth } from "@/lib/auth-context";
import { useApp } from "@/lib/app-context";
import { getRefusalMessage } from "@/lib/error-messages";
import type { CartLineItem } from "@/types/cart";
import type { SavedAddress, Campus } from "@/types";
import {
  applyCoupon,
  buildCheckoutSummary,
  getCustomerInfo,
  payOrdersWithWallet,
  startPaystackPayment,
} from "@/services/checkout";
import { priceChanged } from "@/lib/delivery";
import { checkoutOrdersApi, cancelUnpaidOrders, fetchDeliveryOffers } from "@/services/orders";
import type { AddressFormValues } from "@/components/checkout/AddressForm";
import type {
  CheckoutCustomer,
  CheckoutPaymentMethod,
  CheckoutPhase,
  CouponState,
} from "@/types/checkout";

type CustomerErrors = Partial<Record<keyof CheckoutCustomer, string>>;

const NO_COUPON: CouponState = { code: "", status: "idle" };

function customerProblems(customer: CheckoutCustomer): CustomerErrors {
  const errors: CustomerErrors = {};
  if (!customer.fullName.trim()) errors.fullName = "Enter your full name";
  if (!customer.email.trim()) errors.email = "Enter your email";
  else if (!/^\S+@\S+\.\S+$/.test(customer.email)) errors.email = "Enter a valid email address";
  if (!customer.phone.trim()) errors.phone = "Enter your phone number";
  return errors;
}

export function useCheckout() {
  const router = useRouter();
  const { items, clearCart } = useCart();
  const { status, user } = useAuth();
  const { selectedCampus, setSelectedCampus } = useApp();
  const queryClient = useQueryClient();

  const [phase, setPhase] = useState<CheckoutPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  /** Guards against a second submit before `phase` has re-rendered. */
  const busyRef = useRef(false);
  const isBusy = phase === "placing" || phase === "paying" || phase === "leaving";

  // ── Contact details and saved addresses ──
  const [edits, setCustomer] = useState<Partial<CheckoutCustomer>>({});
  const [customerErrors, setCustomerErrors] = useState<CustomerErrors>({});
  const addressesQuery = useAddresses();
  const addresses = useMemo<SavedAddress[]>(() => addressesQuery.data ?? [], [addressesQuery.data]);
  const createAddressMutation = useCreateAddress();
  const updateAddressMutation = useUpdateAddress();
  const deleteAddressMutation = useDeleteAddress();
  const [chosenAddressId, setChosenAddressId] = useState<string | null>(null);
  const selectedAddress =
    addresses.find((a) => a.id === chosenAddressId) ??
    addresses.find((a) => a.isDefault) ??
    addresses[0] ??
    null;

  const setCustomerField = useCallback((field: keyof CheckoutCustomer, value: string) => {
    setCustomer((prev) => ({ ...prev, [field]: value }));
    setCustomerErrors((prev) => ({ ...prev, [field]: undefined }));
  }, []);

  const addAddress = useCallback(
    async (values: AddressFormValues) => {
      const created = await createAddressMutation.mutateAsync(values);
      setChosenAddressId(created.id);
    },
    [createAddressMutation]
  );

  const updateAddress = useCallback(
    async (id: string, values: AddressFormValues) => {
      await updateAddressMutation.mutateAsync({ id, patch: values });
    },
    [updateAddressMutation]
  );

  const deleteAddress = useCallback(
    async (id: string) => {
      await deleteAddressMutation.mutateAsync(id);
    },
    [deleteAddressMutation]
  );

  const selectAddress = useCallback((address: SavedAddress) => {
    setChosenAddressId(address.id);
  }, []);

  // ── Cart, delivery and promo code ──
  const activeItems = useMemo(
    () => items.filter((i) => !i.savedForLater) as CartLineItem[],
    [items]
  );
  // Vendor names come from the shared vendor cache; load any that are missing.
  const vendorsLoaded = useEnsureVendors(activeItems.map((i) => i.vendorId));

  const vendorIds = [...new Set(activeItems.map((i) => i.vendorId))].sort();
  const productIds = [...new Set(activeItems.map(i => i.product.id))].sort();
  const offersQuery = useQuery({
    queryKey: ["delivery-offers", status, vendorIds, productIds],
    queryFn: () => fetchDeliveryOffers(vendorIds, productIds),
    enabled: vendorIds.length > 0 && status !== "loading",
    // Fees must be current each time checkout is opened.
    staleTime: 0,
  });

  const [deliveryChoices, setDeliveryChoices] = useState<Record<string, string>>({});
  const [coupon, setCoupon] = useState<CouponState>(NO_COUPON);
  const discount = coupon.status === "valid" ? (coupon.appliedDiscount ?? 0) : 0;

  const summary = useMemo(
    () =>
      activeItems.length > 0 && offersQuery.data
        ? buildCheckoutSummary({
            items: activeItems,
            deliveryOffers: offersQuery.data,
            choices: deliveryChoices,
            discount,
          })
        : null,
    // `vendorsLoaded` re-reads the seller names once they arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeItems, offersQuery.data, deliveryChoices, discount, vendorsLoaded]
  );

  const handoverIssue = summary?.vendorGroups.map(g => restriction(offersQuery.data?.[g.vendorId],
    g.selectedDelivery?.method === "campus_delivery", g.vendorName)).filter(Boolean).join(" ");
  const needsAddress = summary?.vendorGroups.some((g) => g.selectedDelivery?.method === "campus_delivery");
  const destination = needsAddress ? selectedAddress : null;

  const profile = status === "authenticated" && user ? getCustomerInfo(user.id) : null;
  const customer: CheckoutCustomer = {
    fullName: edits.fullName ?? (destination?.contactName || profile?.fullName || ""),
    email: edits.email ?? profile?.email ?? "",
    phone: edits.phone ?? (destination?.contactPhone || profile?.phone || ""),
  };

  function validateDelivery() {
    const errors = customerProblems(customer);
    setCustomerErrors(errors);
    return Object.keys(errors).length === 0;
  }

  const selectDeliveryOption = useCallback((vendorId: string, method: string) => {
    if (busyRef.current) return;
    setDeliveryChoices((prev) => ({ ...prev, [vendorId]: method }));
  }, []);

  /** Delivery goes back to each seller's default on a new campus. */
  const changeCampus = useCallback(
    (campus: Campus) => {
      if (busyRef.current) return;
      setSelectedCampus(campus);
      setDeliveryChoices({});
      setError(null);
    },
    [setSelectedCampus]
  );

  const applyCouponCode = useCallback(async (code: string) => {
    const normalized = code.trim().toUpperCase();
    if (!normalized || busyRef.current) return;
    setCoupon({ code: normalized, status: "loading" });
    setCoupon(await applyCoupon(normalized));
  }, []);

  const removeCoupon = useCallback(() => setCoupon(NO_COUPON), []);

  // Re-price an applied code when the cart changes so the shown discount
  // matches what the server will charge.
  const itemsSubtotal = summary?.pricing.itemsSubtotal;
  useEffect(() => {
    if (coupon.status !== "valid") return;
    let cancelled = false;
    void applyCoupon(coupon.code).then((next) => {
      if (!cancelled) setCoupon(next);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsSubtotal]);

  // ── Payment ──
  // Kampmax credit, as on mobile: offered when there is some, on by default, taken off what is paid now.
  const creditQuery = useQuery({ queryKey: ["referrals", "credit-offer"], queryFn: fetchMyCreditOffer, enabled: status === "authenticated", staleTime: 60_000 });
  const [useCredit, setUseCredit] = useState(true);
  const orderTotal = summary?.pricing.finalTotal ?? 0;
  const creditOffer = creditToUse(creditQuery.data?.balance ?? 0, orderTotal, creditQuery.data?.maxPercent ?? 0);
  const creditUsed = useCredit ? creditOffer : 0;
  const amountDue = Math.max(0, orderTotal - creditUsed);

  const [paymentMethod, setPaymentMethod] = useState<CheckoutPaymentMethod>("paystack");
  // The server remains the authority on whether the balance covers the order.
  const walletQuery = useQuery({
    queryKey: ["wallet", "balance", user?.id ?? ""],
    queryFn: fetchMyWalletBalance,
    enabled: status === "authenticated",
  });
  const walletBalance = walletQuery.data?.balance;

  // Coming back from Paystack via the browser Back button restores this page
  // mid-payment; reset so the order button is usable again.
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      busyRef.current = false;
      setPhase("idle");
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  /** What the customer still has to fix before an order can be placed. */
  function blocker(): string | null {
    if (!summary) return "Your cart is still loading.";
    if (paymentMethod === "handover" && handoverIssue) return handoverIssue;
    const errors = customerProblems(customer);
    setCustomerErrors(errors);
    if (Object.keys(errors).length > 0) return "Please fill in your contact details.";
    if (needsAddress && !selectedAddress) return "Please select or add a delivery address.";
    const stuck = summary.vendorGroups.find((g) => !g.selectedDelivery);
    if (stuck) {
      return `${stuck.vendorName} isn't offering delivery or pickup right now. Remove their items to continue.`;
    }
    // Catch a short wallet before any order is created.
    if (paymentMethod === "wallet" && (walletBalance === undefined || walletBalance < amountDue)) {
      return "Your wallet balance is too low for this order. Top up or choose another payment method.";
    }
    return null;
  }

  function fail(message: string) {
    busyRef.current = false;
    setPhase("failed");
    setError(message);
  }

  /**
   * An order only goes through if its payment does: cancel the orders just
   * created (a paid one is refused, and the backend expires any that slip
   * through, e.g. a closed tab).
   */
  async function abandon(orderIds: string[], cause: unknown) {
    await cancelUnpaidOrders(orderIds);
    // Paystack only charges on its own page, which was never reached. A wallet
    // payment is known not to have happened only if the server refused it.
    const code = (cause as { status?: number } | null)?.status;
    const uncharged = paymentMethod === "paystack" || (code !== undefined && code < 500);
    const reason = getRefusalMessage(cause).replace(/[.!?]?$/, (end) => end || ".");
    fail(
      `${reason} ${
        uncharged
          ? "Your order was not placed and you have not been charged."
          : "Check My Orders before trying again."
      }`
    );
  }

  /** Creates one order per seller, then pays for all of them with a single charge. */
  async function placeOrder() {
    if (busyRef.current) return;
    const problem = blocker();
    if (problem || !summary) {
      setError(problem);
      return;
    }
    busyRef.current = true;
    setError(null);
    setPhase("placing");

    let orderIds: string[] = [];
    try {
      const placed = await checkoutOrdersApi({
        payOnDelivery: paymentMethod === "handover" || undefined,
        address: {
          fullName: customer.fullName,
          phone: customer.phone,
          address: destination ? destination.address || destination.label : "Campus pickup",
          city: orderCity(selectedCampus.name),
          campus: selectedCampus.name || destination?.campusId,
          locationNote: destination?.notes,
          ...(typeof destination?.latitude === "number" && typeof destination.longitude === "number"
            ? { latitude: destination.latitude, longitude: destination.longitude }
            : {}),
        },
        // The server prices delivery from each seller's settings.
        deliveries: summary.vendorGroups.flatMap((g) =>
          g.selectedDelivery ? [{ vendorId: g.vendorId, method: g.selectedDelivery.method, stationId: g.selectedDelivery.stationId }] : []
        ),
        promotionCode: coupon.status === "valid" ? coupon.code : undefined,
        useCredit: creditUsed > 0 ? true : undefined,
      });
      orderIds = placed.data.flatMap((o) => (o.backendId ? [o.backendId] : []));
      // The server's own reason (e.g. a promo that just expired) is shown.
      if (placed.error || orderIds.length === 0) {
        const status = placed.error?.status;
        const message = getRefusalMessage(placed.error);
        fail(
          typeof status !== "number" || status >= 500
            ? `${message} Check My Orders before trying again.`
            : message
        );
        return;
      }

      // The server worked out the delivery fee from the distance. If that is not what the buyer was shown, the
      // orders stay unpaid and the buyer reviews the new price on the order page before anything is charged.
      if (paymentMethod === "handover" || priceChanged(orderTotal, placed.data.map((o) => ({ totalAmount: o.total })))) {
        setPhase("leaving");
        clearCart(paymentMethod === "handover");
        router.replace(orderIds.length === 1 ? `/orders/${orderIds[0]}` : "/orders");
        return;
      }

      setPhase("paying");

      // Wallet: confirmed in one step, so there is no redirect to Paystack.
      if (paymentMethod === "wallet") {
        const paid = await payOrdersWithWallet(orderIds);
        void queryClient.invalidateQueries({ queryKey: ["wallet"] });
        if (!paid.data) return await abandon(orderIds, paid.error);
        setPhase("leaving");
        clearCart();
        router.replace(`/orders/${paid.data}`);
        return;
      }

      // Paystack: the customer pays on its page and returns to /checkout/callback,
      // which verifies the payment before the cart is cleared.
      const started = await startPaystackPayment(orderIds, `${window.location.origin}/checkout/callback`);
      if (!started.data) return await abandon(orderIds, started.error);
      setPhase("leaving");
      window.location.assign(started.data);
    } catch (err) {
      await abandon(orderIds, err);
    }
  }

  return {
    phase,
    isBusy,
    error,
    summary,

    customer,
    setCustomerField,
    customerErrors,
    addresses,
    selectedAddress,
    addAddress,
    updateAddress,
    deleteAddress,
    selectAddress,

    selectedCampus,
    changeCampus,
    selectDeliveryOption,
    needsAddress,
    handoverIssue,
    validateDelivery,

    coupon,
    applyCouponCode,
    removeCoupon,

    paymentMethod,
    setPaymentMethod,
    walletBalance,

    creditOffer,
    creditUsed,
    useCredit,
    setUseCredit,
    amountDue,

    placeOrder,
    isCustomer: status === "authenticated",
  };
}
