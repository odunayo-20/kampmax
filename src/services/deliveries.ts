import { apiClient, type ApiError } from "@/lib/api-client";
import type {
  DeliveryStatus,
  FailureReason,
  FeeApproval,
  Shipment,
  SplitReason,
  SplitRequest,
} from "@/lib/delivery";

// ============================================================
// SHIPMENTS, DELIVERY-FEE APPROVALS AND SPLIT REQUESTS — LIVE API
// ============================================================
// Money on these routes is integer kobo. Each call throws the ApiError so
// the screen can show the server's own reason.

async function unwrap<T>(request: Promise<{ data: T; error: ApiError | null }>): Promise<T> {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}

interface RawShipment {
  id: string;
  sequence: number;
  method: Shipment["method"];
  status: DeliveryStatus;
  feeKobo: number | string;
  failureReason: FailureReason | null;
  items?: { id: string; productName: string; quantity: number }[];
  actions?: DeliveryStatus[];
}

const toShipment = (d: RawShipment): Shipment => ({
  id: d.id,
  sequence: d.sequence,
  method: d.method,
  status: d.status,
  feeKobo: Number(d.feeKobo),
  failureReason: d.failureReason ?? null,
  items: (d.items ?? []).map((i) => ({ id: i.id, name: i.productName, quantity: i.quantity })),
  actions: d.actions ?? [],
});

/** GET /orders/:orderId/deliveries: the buyer's or the store owner's view (the owner also gets the moves available). */
export async function fetchOrderShipments(orderId: string): Promise<Shipment[]> {
  const rows = await unwrap(apiClient.get<RawShipment[]>(`/orders/${encodeURIComponent(orderId)}/deliveries`));
  return (Array.isArray(rows) ? rows : []).map(toShipment);
}

/** What a purchase adds to a shipment: how far, and a fee rise waiting for a yes. */
export interface PurchaseDelivery {
  deliveryId: string;
  orderId: string;
  distanceKm: number | null;
  distanceEstimated: boolean;
  pendingApproval: FeeApproval | null;
}

/** GET /purchases/:id */
export async function fetchPurchaseDeliveries(purchaseId: string): Promise<PurchaseDelivery[]> {
  const view = await unwrap(
    apiClient.get<{ deliveries?: PurchaseDelivery[] }>(`/purchases/${encodeURIComponent(purchaseId)}`)
  );
  return (view?.deliveries ?? []).map((d) => ({
    ...d,
    distanceKm: d.distanceKm ?? null,
    pendingApproval: d.pendingApproval ?? null,
  }));
}

/** POST /purchases/delivery-quotes/:quoteId/approve|reject */
export async function answerFee(quoteId: string, accept: boolean): Promise<void> {
  await unwrap(
    apiClient.post(`/purchases/delivery-quotes/${encodeURIComponent(quoteId)}/${accept ? "approve" : "reject"}`, {})
  );
}

/** GET /orders/:orderId/delivery-splits */
export async function fetchOrderSplits(orderId: string): Promise<SplitRequest[]> {
  const rows = await unwrap(apiClient.get<SplitRequest[]>(`/orders/${encodeURIComponent(orderId)}/delivery-splits`));
  return Array.isArray(rows) ? rows.map((r) => ({ ...r, extraFeeKobo: Number(r.extraFeeKobo) })) : [];
}

/** POST /delivery-splits/:id/approve|decline: the buyer's answer to an extra charge for a second shipment. */
export async function answerSplit(id: string, accept: boolean): Promise<void> {
  await unwrap(apiClient.post(`/delivery-splits/${encodeURIComponent(id)}/${accept ? "approve" : "decline"}`, {}));
}

/** POST /deliveries/:id/status: the seller moves a shipment on. A failure needs a reason; the server checks the move. */
export async function moveShipment(
  id: string,
  status: DeliveryStatus,
  extra: { reason?: FailureReason; note?: string } = {}
): Promise<void> {
  await unwrap(apiClient.post(`/deliveries/${encodeURIComponent(id)}/status`, { status, ...extra }));
}

/** POST /deliveries/:id/split-requests: the seller asks to send an order in two. The seller never names a fee. */
export async function requestSplit(
  deliveryId: string,
  body: { reason: SplitReason; note?: string; plan: { shipments: { orderItemIds: string[] }[] } }
): Promise<void> {
  await unwrap(apiClient.post(`/deliveries/${encodeURIComponent(deliveryId)}/split-requests`, body));
}

/** POST /delivery-splits/:id/cancel */
export async function cancelSplit(id: string): Promise<void> {
  await unwrap(apiClient.post(`/delivery-splits/${encodeURIComponent(id)}/cancel`, {}));
}
