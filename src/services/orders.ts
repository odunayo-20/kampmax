import { Order, OrderStatus, DeliveryMethod, PaymentMethod, PaymentStatus, OrderTimelineEntry, CartItem, Product } from "@/types";
import { getProductById } from "@/services/products";
import { apiClient, ApiError } from "@/lib/api-client";
import { toReturnRequest } from "@/lib/returns";
import type { CheckoutDeliveryMethod, VendorDeliveryOffer } from "@/types/checkout";

// ============================================================
// BACKEND RESPONSE & DTO TYPES (from NestJS Orders Module)
// ============================================================

export type BackendOrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED"
  | "REFUNDED";

export interface BackendOrderItemResponse {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  productImage: string | null;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  selectedVariation: { name: string; option: string } | null;
}

export interface BackendOrderAddressResponse {
  id: string;
  fullName: string;
  phone: string;
  address: string;
  city: string;
  campus: string | null;
  locationNote: string | null;
  latitude: number | null;
  longitude: number | null;
}

export interface BackendOrderStatusHistoryResponse {
  id: string;
  status: BackendOrderStatus;
  note: string | null;
  changedBy: string | null;
  createdAt: string | Date;
}

export interface BackendOrderListItem {
  payOnDelivery?: boolean;
  id: string;
  orderNumber: string;
  vendorId: string;
  vendorName: string;
  campusId: string;
  status: BackendOrderStatus;
  subtotal: number;
  deliveryFee: number;
  discountAmount?: number | string;
  promotionCode?: string | null;
  totalAmount: number;
  itemCount: number;
  createdAt: string | Date;
}

export interface BackendOrderDetail extends BackendOrderListItem {
  purchaseId?: string | null;
  notes: string | null;
  items: BackendOrderItemResponse[];
  address: BackendOrderAddressResponse;
  statusHistory: BackendOrderStatusHistoryResponse[];
  updatedAt: string | Date;
  dispute?: {
    openedAt: string | Date;
    reason: string | null;
    resolvedAt: string | Date | null;
    resolution: string | null;
  } | null;
  settled?: boolean;
  deliveredAt?: string | null;
  returnWindowEndsAt?: string | null;
  returnRequest?: unknown;
}

export interface BackendPaginatedOrders {
  items: BackendOrderListItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CheckoutAddressPayload {
  fullName: string;
  phone: string;
  address: string;
  city: string;
  campus?: string;
  locationNote?: string;
  latitude?: number;
  longitude?: number;
}

export interface CheckoutPayload {
  payOnDelivery?: boolean;
  vendorId?: string;
  address: CheckoutAddressPayload;
  notes?: string;
  /** Chosen method per vendor; the server prices it from the vendor's settings. */
  deliveries?: Array<{ vendorId: string; method: CheckoutDeliveryMethod; stationId?: string }>;
  /** Promotion code to apply; the server re-validates and prices it. */
  promotionCode?: string;
  /** Pay part of the order with Kampmax credit; the server works out how much. */
  useCredit?: boolean;
}

/** Delivery/pickup settings of the given vendors (GET /orders/delivery-options). */
export async function fetchDeliveryOffers(
  vendorIds: string[], productIds: string[] = []
): Promise<Record<string, VendorDeliveryOffer>> {
  const ids = [...new Set(vendorIds)];
  if (ids.length === 0) return {};
  const { data } = await apiClient.get<VendorDeliveryOffer[]>(
    `/orders/delivery-options?vendorIds=${ids.join(",")}&productIds=${productIds.join(",")}`
  );
  return Object.fromEntries((Array.isArray(data) ? data : []).map((o) => [o.vendorId, o]));
}

// In-memory cache for fast lookups and sync fallbacks
let cachedOrders: Order[] = [];

/**
 * Maps backend OrderStatus enum to frontend OrderStatus union.
 */
export function mapBackendOrderStatusToFrontend(status: BackendOrderStatus | string): OrderStatus {
  switch (status) {
    case "PENDING":
      return "placed";
    case "CONFIRMED":
      return "confirmed";
    case "PROCESSING":
      return "preparing";
    case "SHIPPED":
      return "out_for_delivery";
    case "DELIVERED":
      return "delivered";
    case "CANCELLED":
    case "REFUNDED":
      return "cancelled";
    default:
      return "placed";
  }
}

/**
 * Maps frontend OrderStatus union to backend OrderStatus enum.
 */
export function mapFrontendOrderStatusToBackend(status: OrderStatus): BackendOrderStatus {
  switch (status) {
    case "placed":
      return "PENDING";
    case "confirmed":
      return "CONFIRMED";
    case "preparing":
      return "PROCESSING";
    case "ready":
      return "PROCESSING";
    case "out_for_delivery":
      return "SHIPPED";
    case "delivered":
      return "DELIVERED";
    case "cancelled":
      return "CANCELLED";
    default:
      return "PENDING";
  }
}

/**
 * Maps backend OrderListItem or OrderDetail to frontend Order model.
 */
export function mapBackendOrderToFrontend(
  raw: BackendOrderDetail | (BackendOrderListItem & Partial<BackendOrderDetail>)
): Order {
  const subtotal = Number(raw.subtotal || 0);
  const deliveryFee = Number(raw.deliveryFee || 0);
  const totalAmount = Number(raw.totalAmount || subtotal + deliveryFee);
  const discountAmount = Number(raw.discountAmount || 0);
  // The platform fee is charged to the vendor and is not part of the customer's total.
  const platformFee = 0;

  const items: CartItem[] = (raw.items || []).map((item) => {
    const existingProduct = getProductById(item.productId);
    const product: Product = existingProduct || {
      id: item.productId,
      title: item.productName || "Product",
      description: item.productName || "",
      price: Number(item.unitPrice || 0),
      categoryId: "general",
      vendorId: raw.vendorId,
      campusId: raw.campusId || "",
      images: item.productImage ? [item.productImage] : [],
      condition: "New",
      status: "available",
      createdAt: typeof raw.createdAt === "string" ? raw.createdAt : new Date(raw.createdAt).toISOString(),
    };

    const selectedVariation = item.selectedVariation;
    const variantLabel = selectedVariation
      ? `${selectedVariation.name}: ${selectedVariation.option}`
      : undefined;
    const selectedVariants = selectedVariation
      ? { [selectedVariation.name]: selectedVariation.option }
      : undefined;

    return {
      id: item.id,
      product,
      quantity: Number(item.quantity || 1),
      variantLabel,
      selectedVariants,
      selectedVariation,
      unitPrice: Number(item.unitPrice || product.price),
    };
  });

  const timeline: OrderTimelineEntry[] = (raw.statusHistory || []).map((sh) => ({
    status: mapBackendOrderStatusToFrontend(sh.status),
    timestamp: typeof sh.createdAt === "string" ? sh.createdAt : new Date(sh.createdAt).toISOString(),
    message: sh.note || `Order status updated to ${sh.status.toLowerCase()}`,
  }));

  if (timeline.length === 0) {
    timeline.push({
      status: mapBackendOrderStatusToFrontend(raw.status),
      timestamp: typeof raw.createdAt === "string" ? raw.createdAt : new Date(raw.createdAt).toISOString(),
      message: "Order placed successfully",
    });
  }

  const deliveryAddress = raw.address
    ? [raw.address.address, raw.address.campus, raw.address.city].filter(Boolean).join(", ")
    : undefined;

  const createdAtStr = typeof raw.createdAt === "string" ? raw.createdAt : new Date(raw.createdAt).toISOString();
  const updatedAtStr = raw.updatedAt
    ? typeof raw.updatedAt === "string"
      ? raw.updatedAt
      : new Date(raw.updatedAt).toISOString()
    : undefined;

  let paymentStatus: PaymentStatus = "pending";
  if (raw.status === "CONFIRMED" || raw.status === "PROCESSING" || raw.status === "SHIPPED" || raw.status === "DELIVERED") {
    paymentStatus = "paid";
  } else if (raw.status === "REFUNDED") {
    paymentStatus = "refunded";
  }

  return {
    id: raw.orderNumber || raw.id,
    backendId: raw.id,
    payOnDelivery: raw.payOnDelivery,
    purchaseId: raw.purchaseId ?? null,
    buyerId: "", // authorized user
    vendorId: raw.vendorId,
    vendorName: raw.vendorName || undefined,
    items: items,
    itemCount: typeof raw.itemCount === "number" ? raw.itemCount : items.length,
    subtotal,
    platformFee,
    deliveryFee,
    discountAmount,
    total: totalAmount,
    status: mapBackendOrderStatusToFrontend(raw.status),
    deliveryMethod: "delivery",
    deliveryAddress,
    paymentMethod: "paystack",
    paymentStatus,
    createdAt: createdAtStr,
    updatedAt: updatedAtStr,
    notes: raw.notes || undefined,
    timeline,
    dispute: raw.dispute
      ? {
          openedAt: new Date(raw.dispute.openedAt).toISOString(),
          reason: raw.dispute.reason,
          resolvedAt: raw.dispute.resolvedAt ? new Date(raw.dispute.resolvedAt).toISOString() : undefined,
          resolution: raw.dispute.resolution,
        }
      : undefined,
    settled: raw.settled === true,
    deliveredAt: raw.deliveredAt ?? undefined,
    returnWindowEndsAt: raw.returnWindowEndsAt ?? null,
    returnRequest: toReturnRequest(raw.returnRequest),
  };
}

/**
 * Maps an order the server just returned and keeps the local copy in step, so
 * every page that reads the cache sees the change. Errors pass through.
 */
function cacheResult(
  id: string,
  data: BackendOrderDetail | null,
  error: ApiError | null
): { data: Order | null; error: ApiError | null } {
  if (error || !data || !data.id) return { data: null, error };
  const mapped = mapBackendOrderToFrontend(data);
  const idx = cachedOrders.findIndex((o) => o.id === mapped.id || o.id === id);
  if (idx >= 0) cachedOrders[idx] = mapped;
  else cachedOrders.unshift(mapped);
  return { data: mapped, error: null };
}

// ============================================================
// ASYNC API CLIENT METHODS
// ============================================================

export interface FetchOrdersParams {
  page?: number;
  limit?: number;
}

/**
 * Fetch authenticated user orders from backend API.
 * GET /api/v1/orders
 */
export async function fetchOrders(
  params: FetchOrdersParams = {}
): Promise<{ data: Order[]; total: number; page: number; limit: number; totalPages: number; error: ApiError | null }> {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.append("page", String(params.page));
  if (params.limit) searchParams.append("limit", String(params.limit));

  const queryString = searchParams.toString();
  const path = `/orders${queryString ? `?${queryString}` : ""}`;

  const { data, error } = await apiClient.get<BackendPaginatedOrders>(path);

  if (error || !data || !Array.isArray(data.items)) {
    return {
      data: cachedOrders,
      total: cachedOrders.length,
      page: 1,
      limit: params.limit || 20,
      totalPages: 1,
      error,
    };
  }

  const mapped = data.items.map(mapBackendOrderToFrontend);
  // Update cache: the first page replaces it, later pages are added to it so earlier orders stay known.
  cachedOrders =
    params.page && params.page > 1
      ? [...cachedOrders, ...mapped.filter((m) => !cachedOrders.some((o) => o.id === m.id))]
      : mapped;

  return {
    data: mapped,
    total: data.meta.total,
    page: data.meta.page,
    limit: data.meta.limit,
    totalPages: data.meta.totalPages,
    error: null,
  };
}

/**
 * Fetch single order detail from backend API.
 * GET /api/v1/orders/:id
 */
export async function fetchOrderById(
  id: string
): Promise<{ data: Order | null; error: ApiError | null }> {
  const { data, error } = await apiClient.get<BackendOrderDetail>(`/orders/${id}`);

  if (error || !data || !data.id) {
    const fallback = cachedOrders.find((o) => o.id === id) || null;
    return { data: fallback, error };
  }

  const mapped = mapBackendOrderToFrontend(data);

  // Update in cache
  const idx = cachedOrders.findIndex((o) => o.id === mapped.id || o.id === id);
  if (idx >= 0) {
    cachedOrders[idx] = mapped;
  } else {
    cachedOrders.unshift(mapped);
  }

  return { data: mapped, error: null };
}

/**
 * Checkout active cart and create orders.
 * POST /api/v1/purchases/checkout (same body as /orders/checkout)
 */
export async function checkoutOrdersApi(
  payload: CheckoutPayload
): Promise<{ data: Order[]; purchaseId: string | null; error: ApiError | null }> {
  // Answers with {orders} while delivery pricing is off, and with the whole purchase when it is on.
  const { data, error } = await apiClient.post<
    CheckoutPayload,
    { id?: string; orders?: BackendOrderDetail[] }
  >("/purchases/checkout", payload);

  if (error || !data || !Array.isArray(data.orders)) {
    return { data: [], purchaseId: null, error };
  }

  const mapped = data.orders.map(mapBackendOrderToFrontend);
  mapped.forEach((order) => {
    cachedOrders.unshift(order);
  });

  return { data: mapped, purchaseId: data.id ?? null, error: null };
}

// ============================================================
// CAMPUS PICKUP (QR handover)
// ============================================================

export interface PickupCode {
  orderNumber: string;
  /** Text to encode in the QR code. */
  qrPayload: string;
  /** 6-digit manual fallback. */
  pin: string;
}

export interface PickupPreview {
  orderId: string;
  orderNumber: string;
  status: string;
  total: number;
  vendorName: string;
  customerName: string;
  items: Array<{ name: string; quantity: number; variation: string | null }>;
}

/** What the scanner sends: a decoded QR, or order number + PIN. */
export interface PickupScanInput {
  code?: string;
  orderNumber?: string;
  pin?: string;
}

/**
 * The customer's own pickup QR payload and PIN (paid, not yet handed over).
 * GET /api/v1/orders/:id/pickup-code
 */
export async function getPickupCodeApi(
  id: string
): Promise<{ data: PickupCode | null; error: ApiError | null }> {
  const { data, error } = await apiClient.get<PickupCode>(`/orders/${id}/pickup-code`);
  if (error || !data || !data.qrPayload) return { data: null, error };
  return { data, error: null };
}

/**
 * Scanner: verify a code and preview the order. Changes nothing.
 * POST /api/v1/orders/pickup/lookup
 */
export async function lookupPickupApi(
  input: PickupScanInput
): Promise<{ data: PickupPreview | null; error: ApiError | null }> {
  const { data, error } = await apiClient.post<PickupScanInput, PickupPreview>(
    "/orders/pickup/lookup",
    input
  );
  if (error || !data || !data.orderNumber) return { data: null, error };
  return { data, error: null };
}

/**
 * Scanner: confirm the handover (marks delivered, releases escrow).
 * POST /api/v1/orders/pickup/complete
 */
export async function completePickupApi(
  input: PickupScanInput
): Promise<{ data: PickupPreview | null; error: ApiError | null }> {
  const { data, error } = await apiClient.post<PickupScanInput, PickupPreview>(
    "/orders/pickup/complete",
    input
  );
  if (error || !data || !data.orderNumber) return { data: null, error };
  return { data, error: null };
}

/**
 * Customer confirms they received a shipped order. The vendor is paid when the
 * 3-day return window ends (or the buyer's refund request is settled).
 * PATCH /api/v1/orders/:id/confirm-receipt
 */
export async function confirmOrderReceiptApi(
  id: string
): Promise<{ data: Order | null; error: ApiError | null }> {
  const { data, error } = await apiClient.patch<Record<string, never>, BackendOrderDetail>(
    `/orders/${id}/confirm-receipt`,
    {}
  );
  return cacheResult(id, data, error);
}

/**
 * Report a problem with a paid order. The server records the dispute and puts the
 * vendor's payout on hold; nothing is claimed in the UI until this succeeds.
 * POST /api/v1/orders/:id/dispute
 */
export async function openOrderDisputeApi(
  id: string,
  reason: string,
  statement: string
): Promise<{ data: Order | null; error: ApiError | null }> {
  const { data, error } = await apiClient.post<{ reason: string; statement: string }, BackendOrderDetail>(
    `/orders/${id}/dispute`,
    { reason, statement }
  );
  return cacheResult(id, data, error);
}

/**
 * Ask for a refund (and maybe a return) on a delivered order, within the
 * 3-day window. Once per order; the vendor's payout waits until it is settled.
 * POST /api/v1/orders/:id/return
 */
export async function requestReturnApi(
  id: string,
  input: { items: { orderItemId: string; quantity: number }[]; reason: string; statement?: string }
): Promise<{ data: Order | null; error: ApiError | null }> {
  const { data, error } = await apiClient.post<typeof input, BackendOrderDetail>(`/orders/${id}/return`, input);
  return cacheResult(id, data, error);
}

export type BuyerReturnStep = "accept-offer" | "escalate" | "withdraw";

/**
 * The buyer's next step on their refund request: take the vendor's offer, ask
 * Kampmax to decide, or withdraw it.
 * POST /api/v1/orders/:id/return/{accept-offer|escalate|withdraw}
 */
export async function moveReturnApi(
  id: string,
  step: BuyerReturnStep
): Promise<{ data: Order | null; error: ApiError | null }> {
  const { data, error } = await apiClient.post<Record<string, never>, BackendOrderDetail>(
    `/orders/${id}/return/${step}`,
    {}
  );
  return cacheResult(id, data, error);
}

/**
 * Cancel a pending order.
 * PATCH /api/v1/orders/:id/cancel
 */
export async function cancelOrderApi(
  id: string
): Promise<{ data: Order | null; error: ApiError | null }> {
  const { data, error } = await apiClient.patch<Record<string, never>, BackendOrderDetail>(
    `/orders/${id}/cancel`,
    {}
  );
  return cacheResult(id, data, error);
}

/**
 * Cancel orders whose payment did not go through, so a failed payment never
 * leaves an order behind. Best-effort: the backend only cancels PENDING
 * orders (a paid one is refused) and also expires stragglers on its own.
 */
export async function cancelUnpaidOrders(ids: string[]): Promise<void> {
  await Promise.allSettled(ids.map((id) => cancelOrderApi(id)));
}

// ============================================================
// SYNCHRONOUS FALLBACK GETTERS (for non-async components)
// ============================================================

export function getOrders(): Order[] {
  return cachedOrders;
}

export function getOrderById(id: string): Order | undefined {
  return cachedOrders.find((o) => o.id === id);
}

export function getOrdersByUser(userId: string): Order[] {
  return cachedOrders.filter((o) => !o.buyerId || o.buyerId === userId);
}

