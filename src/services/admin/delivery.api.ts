import { apiClient, type ApiError } from "@/lib/api-client";
import type {
  AdminDeliveryDetail,
  AdminDeliveryRow,
  CampusPricing,
  CampusPricingInput,
  DeliveriesQuery,
  DeliverySettings,
  DeliverySettingsPatch,
  DeliveryStatus,
  DeliveryZone,
  DeliveryZoneInput,
  FailureReason,
  ReconciliationReport,
  SplitApproval,
  SplitRequestRow,
  SplitStatus,
} from "@/types/delivery";

/** Live service over the backend's /admin/delivery, /admin/deliveries and /admin/delivery-splits routes. */

function fail(error: ApiError, fallback: string): never {
  if (error.status === 401) throw new Error("You're signed out. Sign in again to continue.");
  if (error.status === 403) throw new Error("You don't have permission to do that.");
  if (error.status === 404) throw new Error("That no longer exists. Refresh and try again.");
  // 400 and 409 carry the backend's own explanation (a move not allowed, a request already decided...).
  throw new Error(error.message || fallback);
}

const qs = (params: Record<string, string | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const s = sp.toString();
  return s ? `?${s}` : "";
};

export const deliveryService = {
  async settings(): Promise<DeliverySettings> {
    const { data, error } = await apiClient.get<DeliverySettings>("/admin/delivery/settings");
    if (error) fail(error, "Couldn't load the delivery settings.");
    return data;
  },

  async saveSettings(patch: DeliverySettingsPatch): Promise<DeliverySettings> {
    const { data, error } = await apiClient.patch<DeliverySettingsPatch, DeliverySettings>("/admin/delivery/settings", patch);
    if (error) fail(error, "Couldn't save the delivery settings.");
    return data;
  },

  async campusPricing(): Promise<CampusPricing[]> {
    const { data, error } = await apiClient.get<CampusPricing[]>("/admin/delivery/campus-pricing");
    if (error) fail(error, "Couldn't load the campus pricing.");
    return data ?? [];
  },

  async saveCampusPricing(campusId: string, input: CampusPricingInput): Promise<CampusPricing> {
    const { data, error } = await apiClient.put<CampusPricingInput, CampusPricing>(
      `/admin/delivery/campus-pricing/${encodeURIComponent(campusId)}`,
      input
    );
    if (error) fail(error, "Couldn't save the campus pricing.");
    return data;
  },

  async removeCampusPricing(campusId: string): Promise<void> {
    const { error } = await apiClient.delete(`/admin/delivery/campus-pricing/${encodeURIComponent(campusId)}`);
    if (error) fail(error, "Couldn't remove the campus pricing.");
  },

  async zones(campusId?: string): Promise<DeliveryZone[]> {
    const { data, error } = await apiClient.get<DeliveryZone[]>(`/admin/delivery/zones${qs({ campusId })}`);
    if (error) fail(error, "Couldn't load the delivery zones.");
    return data ?? [];
  },

  async createZone(input: DeliveryZoneInput): Promise<DeliveryZone> {
    const { data, error } = await apiClient.post<DeliveryZoneInput, DeliveryZone>("/admin/delivery/zones", input);
    if (error) fail(error, "Couldn't add the zone.");
    return data;
  },

  async updateZone(id: string, patch: Partial<Omit<DeliveryZoneInput, "campusId">>): Promise<DeliveryZone> {
    const { data, error } = await apiClient.patch<typeof patch, DeliveryZone>(`/admin/delivery/zones/${encodeURIComponent(id)}`, patch);
    if (error) fail(error, "Couldn't save the zone.");
    return data;
  },

  async reconciliation(from?: string, to?: string): Promise<ReconciliationReport> {
    const { data, error } = await apiClient.get<ReconciliationReport>(`/admin/delivery/reconciliation${qs({ from, to })}`);
    if (error) fail(error, "Couldn't load the money check.");
    return data;
  },

  async deliveries(query: DeliveriesQuery = {}): Promise<AdminDeliveryRow[]> {
    const { data, error } = await apiClient.get<AdminDeliveryRow[]>(`/admin/deliveries${qs({ status: query.status, method: query.method })}`);
    if (error) fail(error, "Couldn't load the deliveries.");
    return data ?? [];
  },

  async delivery(id: string): Promise<AdminDeliveryDetail> {
    const { data, error } = await apiClient.get<AdminDeliveryDetail>(`/admin/deliveries/${encodeURIComponent(id)}`);
    if (error) fail(error, "Couldn't load the delivery.");
    return data;
  },

  async move(id: string, status: DeliveryStatus, extra: { reason?: FailureReason; note?: string } = {}): Promise<void> {
    const { error } = await apiClient.post(`/admin/deliveries/${encodeURIComponent(id)}/status`, { status, ...extra });
    if (error) fail(error, "Couldn't move the delivery.");
  },

  async splits(status?: SplitStatus): Promise<SplitRequestRow[]> {
    const { data, error } = await apiClient.get<SplitRequestRow[]>(`/admin/delivery-splits${qs({ status })}`);
    if (error) fail(error, "Couldn't load the split requests.");
    return data ?? [];
  },

  async approveSplit(id: string, body: SplitApproval): Promise<void> {
    const { error } = await apiClient.post(`/admin/delivery-splits/${encodeURIComponent(id)}/approve`, body);
    if (error) fail(error, "Couldn't approve the split.");
  },

  async rejectSplit(id: string, note: string): Promise<void> {
    const { error } = await apiClient.post(`/admin/delivery-splits/${encodeURIComponent(id)}/reject`, { note });
    if (error) fail(error, "Couldn't decline the split.");
  },
};
