// What an admin sees of Kampmax Accommodation (/accommodation/admin/*):
// agent applications and the listings waiting for moderation.

// ---------- agents ----------

export type AccommodationAgentStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "SUSPENDED"
  | "REVOKED";

export const AGENT_STATUS_LABELS: Record<AccommodationAgentStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  SUSPENDED: "Suspended",
  REVOKED: "Revoked",
};

export type AgentDocumentType =
  | "IDENTITY"
  | "OWNERSHIP_PROOF"
  | "AUTHORIZATION_LETTER"
  | "BUSINESS_REGISTRATION"
  | "OTHER";

export const AGENT_DOCUMENT_TYPE_LABELS: Record<AgentDocumentType, string> = {
  IDENTITY: "Government ID",
  OWNERSHIP_PROOF: "Proof of ownership",
  AUTHORIZATION_LETTER: "Letter of authorization",
  BUSINESS_REGISTRATION: "Business registration",
  OTHER: "Other document",
};

export type AgentDocumentStatus = "PENDING" | "ACCEPTED" | "REJECTED";

export interface AgentDocument {
  id: string;
  documentType: AgentDocumentType;
  originalFilename: string | null;
  status: AgentDocumentStatus;
  rejectionReason: string | null;
  createdAt: string;
}

export interface AdminAgentListItem {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  agencyName: string | null;
  operatingLocation: string;
  status: AccommodationAgentStatus;
  createdAt: string;
}

export interface AdminAgentDetail {
  id: string;
  userId: string;
  status: AccommodationAgentStatus;
  fullName: string;
  phone: string;
  email: string;
  photoUrl: string | null;
  operatingLocation: string;
  agencyName: string | null;
  businessAddress: string | null;
  /** What the team last asked the applicant for. */
  infoRequest: string | null;
  rejectionReason: string | null;
  suspensionReason: string | null;
  approvedAt: string | null;
  createdAt: string;
  documents: AgentDocument[];
}

/** A file fetched with the admin's sign-in, ready to show from an object URL. */
export interface AgentDocumentFile {
  blob: Blob;
  filename: string | null;
}

/** An agent needs these on file (not rejected) before they can be approved. */
export const AUTHORITY_DOCUMENT_TYPES: AgentDocumentType[] = [
  "OWNERSHIP_PROOF",
  "AUTHORIZATION_LETTER",
];

/** What is still missing before an application can be approved, in plain words. */
export function missingForApproval(documents: AgentDocument[]): string[] {
  const usable = documents.filter((d) => d.status !== "REJECTED");
  const missing: string[] = [];
  if (!usable.some((d) => d.documentType === "IDENTITY")) {
    missing.push("an identity document");
  }
  if (!usable.some((d) => AUTHORITY_DOCUMENT_TYPES.includes(d.documentType))) {
    missing.push("proof of ownership or a letter of authorization");
  }
  return missing;
}

// ---------- listings ----------

export type ListingModerationStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "ADMIN_SUSPENDED";

export const LISTING_MODERATION_LABELS: Record<ListingModerationStatus, string> = {
  DRAFT: "Draft",
  PENDING_APPROVAL: "Waiting for review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  ADMIN_SUSPENDED: "Suspended",
};

export type ListingPublicationStatus = "UNPUBLISHED" | "ACTIVE" | "EXPIRED" | "HIDDEN";

export const LISTING_PUBLICATION_LABELS: Record<ListingPublicationStatus, string> = {
  UNPUBLISHED: "Not published",
  ACTIVE: "Live",
  EXPIRED: "Expired",
  HIDDEN: "Hidden",
};

export interface AdminListingItem {
  id: string;
  title: string;
  agentId: string;
  agentName: string | null;
  moderationStatus: ListingModerationStatus;
  publicationStatus: ListingPublicationStatus;
  availabilityStatus: string;
  submittedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface AdminListingDetail {
  id: string;
  title: string;
  description: string | null;
  propertyId: string;
  unitId: string;
  rentAmount: number;
  currency: string;
  paymentFrequency: string;
  cautionFee: number;
  agencyFee: number;
  agreementFee: number;
  otherCharges: number;
  totalUpfrontCost: number;
  moderationStatus: ListingModerationStatus;
  publicationStatus: ListingPublicationStatus;
  availabilityStatus: string;
  rejectionReason: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  expiresAt: string | null;
  lastAvailabilityConfirmedAt: string | null;
  /** When the team verified the listing; null when it has no badge. */
  verifiedAt: string | null;
  unit: { id: string; unitName: string; unitType: string } | null;
  property: { id: string; title: string; city: string; state: string } | null;
  media: { id: string; mediaId: string; url: string; caption: string | null }[];
  amenities: { id: string; name: string }[];
  subscription: {
    id: string;
    status: string;
    amount: number;
    autoRenew: boolean;
    endsAt: string | null;
  } | null;
  agentId: string;
  agent: { id: string; name: string; fullName: string; status: AccommodationAgentStatus } | null;
  /** Private to the team: the public never sees the street address. */
  location: {
    address: string | null;
    neighbourhood: string | null;
    landmark: string | null;
    latitude: number | null;
    longitude: number | null;
  };
  createdAt: string;
  updatedAt: string;
}

// ---------- payments ----------

export type ListingPaymentStatus = "PENDING" | "SUCCESS" | "FAILED" | "REFUND_PENDING" | "REFUNDED";

export const PAYMENT_STATUS_LABELS: Record<ListingPaymentStatus, string> = {
  PENDING: "Waiting",
  SUCCESS: "Paid",
  FAILED: "Failed",
  REFUND_PENDING: "Needs refund",
  REFUNDED: "Refunded",
};

export const PAYMENT_TYPE_LABELS: Record<string, string> = {
  INITIAL: "First payment",
  RENEWAL: "Automatic renewal",
  RECOVERY: "Manual renewal",
};

export interface AdminPayment {
  id: string;
  subscriptionId: string;
  listingId: string;
  agentId: string;
  agentName: string | null;
  listingTitle: string | null;
  reference: string;
  /** The payment gateway's own reference, for support and reconciliation. */
  gatewayReference: string | null;
  amount: number;
  currency: string;
  paymentType: string;
  billingCycle: number;
  status: ListingPaymentStatus;
  paidAt: string | null;
  failureReason: string | null;
  refundReason: string | null;
  refundedAt: string | null;
  createdAt: string;
}

/** Where money or renewals might be stuck. The sweeps fix most of it by themselves. */
export interface PaymentReconciliation {
  generatedAt: string;
  payments: {
    pendingOverTenMinutes: number;
    oldestPendingSince: string | null;
    refundsOwed: { count: number; amount: number };
  };
  subscriptions: {
    renewalsStuckOverAnHour: number;
    renewalsOverdueOverAnHour: number;
    pastDue: number;
  };
}

/** A file the browser can offer for saving. */
export type DownloadedFile = AgentDocumentFile;

/** Nothing was charged for these, so there is nothing to send back. */
export function isRefundable(p: Pick<AdminPayment, "amount" | "gatewayReference">): boolean {
  return p.amount > 0 && Boolean(p.gatewayReference) && p.gatewayReference !== "FREE";
}

// ---------- reports ----------

export type ReportReason = "FRAUD" | "FAKE_LISTING" | "UNAVAILABLE" | "INCORRECT_INFO" | "DUPLICATE" | "OTHER";

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  FRAUD: "Fraud or scam",
  FAKE_LISTING: "Fake listing",
  UNAVAILABLE: "No longer available",
  INCORRECT_INFO: "Wrong information",
  DUPLICATE: "Duplicate listing",
  OTHER: "Something else",
};

export type ReportStatus = "OPEN" | "RESOLVED" | "DISMISSED";

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  OPEN: "Open",
  RESOLVED: "Resolved",
  DISMISSED: "Dismissed",
};

export interface AdminReport {
  id: string;
  listingId: string;
  listingTitle: string | null;
  listingModerationStatus: ListingModerationStatus | null;
  agentId: string | null;
  agentName: string | null;
  reason: ReportReason;
  description: string | null;
  status: ReportStatus;
  /** How many open reports this listing has: a pile-up is a signal. */
  openReportsOnListing: number;
  reporterId: string;
  /** First name and last initial only. */
  reporterName: string | null;
  reviewedAt: string | null;
  resolution: string | null;
  createdAt: string;
}

/** A report on a roommate card, with the card as it reads now. */
export interface AdminRoommateReport {
  id: string;
  postId: string;
  reason: "CONTACT_DETAILS" | "SCAM" | "HARASSMENT" | "FAKE" | "OTHER";
  description: string | null;
  status: ReportStatus;
  card: { name: string | null; about: string | null; campus: string | null; status: string; removed: boolean };
  /** Open reports on this card: a pile-up is a signal. */
  openReportsOnCard: number;
  /** First name and last initial only. */
  reporterName: string | null;
  reviewedAt: string | null;
  resolution: string | null;
  createdAt: string;
}

export const ROOMMATE_REPORT_REASON_LABELS: Record<AdminRoommateReport["reason"], string> = {
  CONTACT_DETAILS: "Phone, email or link in the card",
  SCAM: "Scam or asking for money",
  HARASSMENT: "Harassment",
  FAKE: "Fake card",
  OTHER: "Something else",
};

export interface ResolveRoommateReportInput {
  decision: "RESOLVED" | "DISMISSED";
  resolution: string;
  /** Also remove the card for good. Only with RESOLVED. */
  takeDown?: boolean;
}

export type MarketPressure = "NO_SUPPLY" | "SHORT" | "BALANCED" | "PLENTY" | "QUIET";

/** One campus: what is on offer against what people ask for. */
export interface CampusMarketRow {
  campusId: string;
  campus: string;
  liveListings: number;
  medianMonthlyRent: number | null;
  enquiries30: number;
  saves30: number;
  enquiriesPerListing: number | null;
  roommateSeekers: number;
  promotedNow: number;
  pressure: MarketPressure;
}

export const MARKET_PRESSURE_TEXT: Record<MarketPressure, string> = {
  NO_SUPPLY: "People ask, nothing is listed",
  SHORT: "Rooms are scarce",
  BALANCED: "Balanced",
  PLENTY: "Plenty of rooms",
  QUIET: "Nothing happening",
};

export interface AdminBoost {
  id: string;
  listingId: string;
  listingTitle: string | null;
  agentName: string | null;
  campus: string | null;
  status: "PENDING" | "ACTIVE" | "FAILED";
  amount: number;
  days: number;
  paidAt: string | null;
  startsAt: string | null;
  endsAt: string | null;
  running: boolean;
  createdAt: string;
}

export interface ResolveReportInput {
  decision: "RESOLVED" | "DISMISSED";
  /** What was found and done; the backend wants 5 to 500 characters. */
  resolution: string;
  /** Also take the listing down. Only meaningful for an approved listing. */
  suspendListing?: boolean;
}

export const RESOLUTION_MIN = 5;
export const RESOLUTION_MAX = 500;

/** Only an approved listing is on the site, so only that can be taken down. */
export function canSuspendFromReport(report: Pick<AdminReport, "listingModerationStatus">): boolean {
  return report.listingModerationStatus === "APPROVED";
}

// ---------- subscriptions (read-only) ----------

export type SubscriptionStatus =
  | "PENDING"
  | "ACTIVE"
  | "PAST_DUE"
  | "SUSPENDED"
  | "EXPIRED"
  | "CANCELLED";

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  PENDING: "Waiting for approval",
  ACTIVE: "Active",
  PAST_DUE: "Past due",
  SUSPENDED: "Suspended",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
};

export interface AdminSubscription {
  id: string;
  listingId: string;
  listingTitle: string | null;
  agentId: string;
  agentName: string | null;
  status: SubscriptionStatus;
  amount: number;
  currency: string;
  durationDays: number;
  startsAt: string | null;
  endsAt: string | null;
  nextBillingAt: string | null;
  autoRenew: boolean;
  billingCycle: number;
  cancelledAt: string | null;
  lastPaymentAt: string | null;
  lastFailureAt: string | null;
  /** Failed renewal charges since the last success; the third suspends the listing. */
  retryCount: number;
  nextRetryAt: string | null;
  createdAt: string;
}

// ---------- overview dashboard ----------

export interface AdminDashboard {
  range: { from: string; to: string };
  agents: { total: number; pending: number; verified: number; suspended: number; newInRange: number };
  properties: number;
  listings: { total: number; active: number; pendingApproval: number; expired: number; suspended: number };
  subscriptions: {
    active: number;
    pastDue: number;
    suspended: number;
    monthlyRecurringRevenue: number;
    averageRevenuePerActiveListing: number | null;
    /** A percentage (12.5 means 12.5%), or null when nothing has started. */
    cancellationRate: number | null;
  };
  payments: {
    revenueInRange: number;
    paidInRange: number;
    failedInRange: number;
    failedPaymentRate: number | null;
    renewalSuccessRate: number | null;
    refundsPending: { count: number; amount: number };
    revenueByMonth: { month: string; revenue: number }[];
  };
  enquiries: { inRange: number; answered: number; averageResponseHours: number | null };
  inspections: {
    requestedInRange: number;
    completedInRange: number;
    enquiryToInspectionRate: number | null;
    completionRate: number | null;
  };
  reports: { open: number; newInRange: number };
}

export interface DashboardRange {
  /** yyyy-mm-dd */
  from?: string;
  /** yyyy-mm-dd, included */
  to?: string;
}

// ---------- settings and packages (Super Admin edits) ----------

export interface AccommodationPackage {
  id: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  durationDays: number;
  isActive: boolean;
}

export interface UpdatePackageInput {
  price?: number;
  durationDays?: number;
  isActive?: boolean;
}

export interface AccommodationSettings {
  availabilityIntervalDays: number;
  availabilityGraceDays: number;
  /** Agents may pay to have a listing shown first, marked "Promoted". Off until the team turns it on. */
  boostEnabled: boolean;
  /** Naira for one promoted period. 0 means free. */
  boostPrice: number;
  boostDays: number;
  /** Promoted places at one campus at a time. */
  boostSlotsPerCampus: number;
}

/** A property type or a facility. The slug is fixed at creation so saved links keep working. */
export interface TaxonomyItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  /** How many properties (types) or listings (facilities) use it. */
  usage: number;
}

export type TaxonomyKind = "categories" | "amenities";

// ---------- agent and renter accommodation flows ----------

export interface AccommodationPage<T> {
  items: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface AccommodationCategoryOption {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
}

export interface AccommodationAmenityOption {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
}

export type AccommodationAgentProfile = Omit<AdminAgentDetail, "userId">;

export interface AccommodationUnit {
  id: string;
  propertyId: string;
  unitName: string;
  unitType: string;
  bedrooms: number;
  bathrooms: number;
  occupancyCapacity: number;
  furnishingStatus: "FURNISHED" | "SEMI_FURNISHED" | "UNFURNISHED";
  availabilityStatus: "AVAILABLE" | "RESERVED" | "OCCUPIED" | "UNAVAILABLE";
}

export interface AccommodationProperty {
  id: string;
  title: string;
  description: string | null;
  categoryId: string;
  categoryName: string | null;
  country: string;
  state: string;
  city: string;
  neighbourhood: string | null;
  address: string;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
  campusId: string | null;
  units: AccommodationUnit[];
  createdAt: string;
  updatedAt: string;
}

export type AccommodationPaymentFrequency =
  | "MONTHLY"
  | "QUARTERLY"
  | "BIANNUALLY"
  | "ANNUALLY"
  | "PER_SEMESTER"
  | "PER_NIGHT";

/** How much interest a listing is getting. Views are page opens, not people. */
export interface ListingStats {
  views: number;
  saves: number;
  enquiries: number;
}

export interface AccommodationListing {
  id: string;
  propertyId: string;
  unitId: string;
  title: string;
  description: string | null;
  rentAmount: number;
  currency: string;
  paymentFrequency: string;
  cautionFee: number;
  agencyFee: number;
  agreementFee: number;
  otherCharges: number;
  totalUpfrontCost: number;
  moderationStatus: ListingModerationStatus;
  publicationStatus: ListingPublicationStatus;
  availabilityStatus: string;
  rejectionReason: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  expiresAt: string | null;
  lastAvailabilityConfirmedAt: string | null;
  /** When the team verified the listing; null when it has no badge. */
  verifiedAt: string | null;
  unit: { id: string; unitName: string; unitType: string } | null;
  property: { id: string; title: string; city: string; state: string } | null;
  media: { id: string; mediaId: string; url: string; caption: string | null }[];
  amenities: { id: string; name: string }[];
  subscription: {
    id: string;
    status: string;
    amount: number;
    autoRenew: boolean;
    endsAt: string | null;
  } | null;
  /** Only the agent's own list carries these. */
  stats?: ListingStats;
  createdAt: string;
  updatedAt: string;
}

export interface PublicAccommodationListing {
  id: string;
  title: string;
  category: { name: string; slug: string } | null;
  neighbourhood: string | null;
  city: string;
  state: string;
  campus: { id: string; name: string } | null;
  rentAmount: number;
  currency: string;
  paymentFrequency: string;
  totalUpfrontCost: number;
  bedrooms: number;
  bathrooms: number;
  furnishingStatus: string;
  coverImage: string | null;
  distanceKm: number | null;
  agent: { id: string; name: string; verified: true };
  /** The Kampmax team checked this listing is real. Not the same as the agent being verified. */
  verified: boolean;
  /** The agent paid to have this shown first. Always marked "Promoted". */
  promoted: boolean;
  /** When the agent last said it is still available; null if never. */
  lastAvailabilityConfirmedAt: string | null;
}

export type SavedAccommodationListing =
  | {
      id: string;
      savedAt: string;
      available: true;
      listing: PublicAccommodationListing;
    }
  | {
      id: string;
      savedAt: string;
      available: false;
      listing: { id: string; title: string | null };
    };

export interface PublicAccommodationListingDetail extends PublicAccommodationListing {
  description: string | null;
  landmark: string | null;
  occupancyCapacity: number;
  charges: {
    rent: number;
    cautionFee: number;
    agencyFee: number;
    agreementFee: number;
    otherCharges: number;
    totalUpfront: number;
  };
  media: { url: string; type: string; caption: string | null }[];
  amenities: { name: string; slug: string }[];
  mapPoint: { latitude: number; longitude: number } | null;
  agentProfile: {
    id: string;
    name: string;
    agencyName: string | null;
    photoUrl: string | null;
    verified: true;
    memberSince: string | null;
    activeListings: number;
    /** How quickly this agent answers. Null fields mean too few enquiries to say. */
    reply?: {
      received: number;
      answeredRate: number | null;
      typicalReplyHours: number | null;
    };
  };
}

export type AccommodationContactMethod = "IN_APP" | "PHONE" | "EMAIL";
export type AccommodationEnquiryStatus =
  | "NEW"
  | "CONTACTED"
  | "INSPECTION_SCHEDULED"
  | "VISITED"
  | "NEGOTIATING"
  | "CLOSED"
  | "CANCELLED"
  | "NOT_INTERESTED"
  | "UNRESPONSIVE";
export type AccommodationInspectionStatus =
  | "REQUESTED"
  | "CONFIRMED"
  | "RESCHEDULE_PROPOSED"
  | "REJECTED"
  | "COMPLETED"
  | "CANCELLED";

export interface AccommodationInspection {
  id: string;
  enquiryId: string;
  listingId: string;
  listingTitle: string | null;
  status: AccommodationInspectionStatus;
  requestedDate: string;
  proposedDate: string | null;
  confirmedDate: string | null;
  notes: string | null;
  createdAt: string;
}

export interface AccommodationEnquiry {
  id: string;
  listingId: string;
  listingTitle: string | null;
  status: AccommodationEnquiryStatus;
  role: "USER" | "AGENT";
  counterpart: string;
  preferredContactMethod: AccommodationContactMethod;
  preferredInspectionDate: string | null;
  firstResponseAt: string | null;
  createdAt: string;
  updatedAt: string;
  contact?: { phone?: string; email?: string };
  messages?: {
    id: string;
    from: "USER" | "AGENT";
    body: string;
    createdAt: string;
  }[];
  inspection?: AccommodationInspection | null;
}

export interface AccommodationPaymentStart {
  subscription: AccommodationSubscription;
  payment: AccommodationPayment;
  authorizationUrl?: string;
  note?: string;
}

export interface AccommodationSubscription {
  id: string;
  listingId: string;
  status: string;
  amount: number;
  currency: string;
  durationDays: number;
  startsAt: string | null;
  endsAt: string | null;
  nextBillingAt: string | null;
  autoRenew: boolean;
  billingCycle: number;
  cancelledAt: string | null;
  lastPaymentAt: string | null;
  lastFailureAt: string | null;
  createdAt: string;
}

export interface AccommodationPayment {
  id: string;
  subscriptionId: string;
  listingId: string;
  reference: string;
  amount: number;
  currency: string;
  paymentType: string;
  billingCycle: number;
  status: ListingPaymentStatus;
  paidAt: string | null;
  failureReason: string | null;
  refundReason: string | null;
  createdAt: string;
}

export interface TaxonomyInput {
  name: string;
  description?: string;
}

export interface TaxonomyUpdate {
  name?: string;
  description?: string;
  isActive?: boolean;
}
