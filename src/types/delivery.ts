/** Delivery pricing, zones, shipments and split requests as the admin API returns them. Money is integer kobo. */

export type PricingMethod = "legacy_flat" | "distance";
export type DeliveryMethod = "self_pickup" | "vendor_managed" | "kampmax_managed";
export type DeliveryStatus =
  | "PENDING"
  | "PREPARING"
  | "READY"
  | "ASSIGNED"
  | "PICKED_UP"
  | "IN_TRANSIT"
  | "DELIVERED"
  | "FAILED"
  | "CANCELLED";
export type FailureReason =
  | "RECIPIENT_UNREACHABLE"
  | "WRONG_ADDRESS"
  | "RECIPIENT_REFUSED"
  | "VENDOR_UNABLE"
  | "OTHER";
export type CostBearer = "vendor" | "student" | "kampmax";
export type SplitStatus = "REQUESTED" | "APPROVED" | "REJECTED" | "CANCELLED" | "APPLIED";
export type StudentApproval = "NOT_REQUIRED" | "REQUIRED" | "APPROVED" | "DECLINED";

export interface DeliverySettings {
  pricingMethod: PricingMethod;
  baseFeeKobo: number;
  perKmKobo: number;
  minFeeKobo: number;
  maxFeeKobo: number;
  roundingStepKobo: number;
  roadFactor: number;
  quoteTtlMinutes: number;
  approvalIncreasePercent: number;
  approvalIncreaseKobo: number;
  selfPickupEnabled: boolean;
  vendorDeliveryEnabled: boolean;
  kampmaxDeliveryEnabled: boolean;
  purchaseFlowEnabled: boolean;
  updatedAt: string;
}

export type DeliverySettingsPatch = Partial<Omit<DeliverySettings, "updatedAt" | "kampmaxDeliveryEnabled">>;

/** A campus override. A null number means the platform value applies. */
export interface CampusPricing {
  campusId: string;
  baseFeeKobo: number | null;
  perKmKobo: number | null;
  minFeeKobo: number | null;
  maxFeeKobo: number | null;
  isActive: boolean;
}

export type CampusPricingInput = Omit<CampusPricing, "campusId">;

export interface DeliveryZone {
  id: string;
  campusId: string;
  name: string;
  centerLatitude: number;
  centerLongitude: number;
  radiusKm: number;
  isActive: boolean;
}

export type DeliveryZoneInput = Omit<DeliveryZone, "id">;

export interface AdminDeliveryRow {
  id: string;
  orderId: string;
  orderNumber: string;
  storeName: string;
  sequence: number;
  method: DeliveryMethod;
  status: DeliveryStatus;
  feeKobo: number;
  failureReason: FailureReason | null;
  updatedAt: string;
}

export interface DeliveryEvent {
  id: string;
  fromStatus: DeliveryStatus | null;
  toStatus: DeliveryStatus;
  actorType: string;
  note: string | null;
  createdAt: string;
}

/** The detail route has no store name; the list row carries it. */
export interface AdminDeliveryDetail extends Omit<AdminDeliveryRow, "storeName"> {
  pickupLabel: string | null;
  pickupAddress: string | null;
  destinationAddress: string | null;
  failureNote: string | null;
  items: { id: string; productName: string; quantity: number }[];
  events: DeliveryEvent[];
  /** The moves an admin may make from here. */
  actions: DeliveryStatus[];
}

export interface DeliveriesQuery {
  status?: DeliveryStatus;
  method?: DeliveryMethod;
}

export interface SplitRequestRow {
  id: string;
  orderId: string;
  orderNumber: string;
  storeName?: string;
  deliveryId: string;
  requestedByType: "vendor" | "admin";
  reason: string;
  note: string | null;
  plan: { shipments: { orderItemIds: string[] }[] };
  status: SplitStatus;
  bearer: CostBearer;
  extraFeeKobo: number;
  studentApproval: StudentApproval;
  decisionNote: string | null;
  createdAt: string;
}

export interface SplitApproval {
  bearer?: CostBearer;
  extraFeeKobo?: number;
  note?: string;
}

export interface ReconciliationCheck {
  code: string;
  title: string;
  count: number;
  sample: string[];
}

export interface ReconciliationReport {
  from: string;
  to: string;
  paid: { itemsKobo: number; deliveryKobo: number; creditKobo: number; paidKobo: number; orders: number };
  refunded: { itemsKobo: number; deliveryKobo: number; creditKobo: number; cashKobo: number; orders: number };
  net: { itemsKobo: number; deliveryKobo: number };
  deliveryByMethod: { method: string; deliveryKobo: number; orders: number }[];
  checks: ReconciliationCheck[];
  ok: boolean;
}
