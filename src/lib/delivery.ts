/** Shipments of an order: how they read to a buyer and a seller, what comes next, and what a split asks. No screens, no network. */


export type DeliveryMethod = 'self_pickup' | 'vendor_managed' | 'kampmax_managed';
export type DeliveryStatus = 'PENDING' | 'PREPARING' | 'READY' | 'ASSIGNED' | 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'FAILED' | 'CANCELLED';
export type FailureReason = 'RECIPIENT_UNREACHABLE' | 'WRONG_ADDRESS' | 'RECIPIENT_REFUSED' | 'VENDOR_UNABLE' | 'OTHER';
export type SplitReason = 'items_ready_at_different_times' | 'separate_pickup_locations' | 'seller_capacity';

export interface Shipment {
  id: string;
  sequence: number;
  method: DeliveryMethod;
  status: DeliveryStatus;
  /** Integer kobo. */
  feeKobo: number;
  failureReason: FailureReason | null;
  items: { id: string; name: string; quantity: number }[];
  /** The moves the signed-in person may make next (the server decides). */
  actions: DeliveryStatus[];
}

/** Money from the delivery routes is in kobo. */
export const koboText = (kobo: number): string =>
  kobo <= 0
    ? 'Free'
    : `₦${(kobo / 100).toLocaleString('en-NG', { minimumFractionDigits: kobo % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;

export type Tone = 'attention' | 'positive' | 'info' | 'neutral' | 'bad';

const WAITING: Record<DeliveryStatus, string> = {
  PENDING: 'Waiting for the seller',
  PREPARING: 'Being prepared',
  READY: 'Ready to go out',
  ASSIGNED: 'Rider assigned',
  PICKED_UP: 'Picked up',
  IN_TRANSIT: 'On the way',
  DELIVERED: 'Delivered',
  FAILED: 'Delivery failed',
  CANCELLED: 'Cancelled',
};

export function statusLabel(method: DeliveryMethod, status: DeliveryStatus): string {
  if (method === 'self_pickup') {
    if (status === 'READY') return 'Ready for pickup';
    if (status === 'DELIVERED') return 'Collected';
  }
  return WAITING[status];
}

export function statusTone(status: DeliveryStatus): Tone {
  if (status === 'DELIVERED') return 'positive';
  if (status === 'FAILED') return 'bad';
  if (status === 'CANCELLED') return 'neutral';
  if (status === 'READY' || status === 'IN_TRANSIT') return 'attention';
  return 'info';
}

/** "Shipment 2 of 3" when an order ships in parts, otherwise just what it is. */
export function shipmentTitle(s: Pick<Shipment, 'sequence' | 'method'>, count: number): string {
  if (count > 1) return `Shipment ${s.sequence} of ${count}`;
  return s.method === 'self_pickup' ? 'Pickup' : 'Delivery';
}

/** Cancelled shipments do not count towards "of N". */
export const liveCount = (shipments: Pick<Shipment, 'status'>[]): number => shipments.filter((s) => s.status !== 'CANCELLED').length;

/** Distance as the server rounds it (km, one decimal), and plain about being a straight-line guess. */
export function distanceText(km: number | null | undefined, estimated: boolean): string {
  if (km == null) return '';
  return `${km.toFixed(1)} km${estimated ? ' (estimated)' : ''}`;
}

export const FAILURE_LABEL: Record<FailureReason, string> = {
  RECIPIENT_UNREACHABLE: "The buyer couldn't be reached",
  WRONG_ADDRESS: 'The address was wrong',
  RECIPIENT_REFUSED: 'The buyer refused it',
  VENDOR_UNABLE: 'The seller could not deliver',
  OTHER: 'Another reason',
};

export const FAILURE_REASONS = (Object.keys(FAILURE_LABEL) as FailureReason[]).map((id) => ({ id, label: FAILURE_LABEL[id] }));

/** The seller's button for a move. */
export function moveLabel(from: DeliveryStatus, to: DeliveryStatus): string {
  if (to === 'PREPARING') return 'Start preparing';
  if (to === 'READY') return from === 'FAILED' ? 'Try again' : 'Mark ready';
  if (to === 'IN_TRANSIT') return 'Send it out';
  if (to === 'DELIVERED') return 'Mark delivered';
  if (to === 'FAILED') return 'Delivery failed';
  return 'Cancel shipment';
}

/**
 * Moves worth a button. Cancelling is left to the order itself. A single shipment is already moved by the order's own
 * buttons, so it only adds the failure path; a split order has no order button per part, so every part gets its moves.
 */
export function sellerMoves(s: Pick<Shipment, 'actions' | 'status'>, shipmentCount: number): DeliveryStatus[] {
  const forward = s.actions.filter((to) => to !== 'CANCELLED');
  if (shipmentCount > 1) return forward;
  return forward.filter((to) => to === 'FAILED' || (s.status === 'FAILED' && to === 'READY'));
}

export const SPLIT_REASON_LABEL: Record<SplitReason, string> = {
  items_ready_at_different_times: 'Items will be ready at different times',
  separate_pickup_locations: 'Items are in different places',
  seller_capacity: "I can't send everything in one trip",
};

export const SPLIT_REASONS = (Object.keys(SPLIT_REASON_LABEL) as SplitReason[]).map((id) => ({ id, label: SPLIT_REASON_LABEL[id] }));

/** A seller may ask to ship in two while the order is a single seller-run delivery that has not gone out. */
export function canRequestSplit(shipments: Pick<Shipment, 'method' | 'status' | 'items'>[]): boolean {
  if (shipments.length !== 1) return false;
  const [only] = shipments;
  return only.method === 'vendor_managed' && ['PENDING', 'PREPARING', 'READY'].includes(only.status);
}

/** The plan the server takes: what stays in shipment 1, what moves to shipment 2. Null until both have something. */
export function splitPlan(allIds: string[], movedIds: string[]): { shipments: { orderItemIds: string[] }[] } | null {
  const moved = allIds.filter((id) => movedIds.includes(id));
  const kept = allIds.filter((id) => !movedIds.includes(id));
  return moved.length > 0 && kept.length > 0 ? { shipments: [{ orderItemIds: kept }, { orderItemIds: moved }] } : null;
}

export interface SplitRequest {
  id: string;
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'APPLIED';
  studentApproval: 'NOT_REQUIRED' | 'REQUIRED' | 'APPROVED' | 'DECLINED';
  /** Integer kobo the buyer is asked to pay for the extra shipment. */
  extraFeeKobo: number;
  reason: string;
  note: string | null;
}

/** The split that is waiting on the buyer's yes or no, if any. */
export const splitAwaitingBuyer = (splits: SplitRequest[]): SplitRequest | undefined =>
  splits.find((s) => s.status === 'APPROVED' && s.studentApproval === 'REQUIRED');

export const splitChargeText = (s: Pick<SplitRequest, 'extraFeeKobo'>): string =>
  `The seller wants to send this order in two parts. The second part costs ${koboText(s.extraFeeKobo)} to deliver. You pay nothing more unless you accept.`;

export interface FeeApproval {
  quoteId: string;
  currentFeeKobo: number;
  newFeeKobo: number;
  reason?: string | null;
}

/** What the buyer is asked to approve when the delivery fee went up after checkout. */
export const feeChangeText = (a: Pick<FeeApproval, 'currentFeeKobo' | 'newFeeKobo'>): string =>
  `The delivery fee changed from ${koboText(a.currentFeeKobo)} to ${koboText(a.newFeeKobo)}. Approve it to pay.`;

/** After checkout, did the server price the orders differently from the preview? If so the buyer reviews before paying. */
export const priceChanged = (previewed: number, orders: { totalAmount: number }[]): boolean =>
  orders.every((o) => Number.isFinite(o.totalAmount)) &&
  Math.round(orders.reduce((sum, o) => sum + o.totalAmount, 0) * 100) !== Math.round(previewed * 100);
