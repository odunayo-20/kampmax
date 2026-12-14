"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminKeys } from "@/lib/query-keys";
import { deliveryService } from "@/services/admin/delivery.api";
import type { DeliveriesQuery, SplitStatus } from "@/types/delivery";

const useRefresh = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: adminKeys.delivery.all });
};

export const useDeliverySettings = () => useQuery({ queryKey: adminKeys.delivery.settings, queryFn: deliveryService.settings });
export const useCampusPricing = () => useQuery({ queryKey: adminKeys.delivery.campusPricing, queryFn: deliveryService.campusPricing });
export const useDeliveryZones = (campusId?: string) =>
  useQuery({ queryKey: adminKeys.delivery.zones(campusId), queryFn: () => deliveryService.zones(campusId) });
export const useReconciliation = (from?: string, to?: string) =>
  useQuery({ queryKey: adminKeys.delivery.reconciliation(from, to), queryFn: () => deliveryService.reconciliation(from, to) });
export const useAdminDeliveries = (query: DeliveriesQuery) =>
  useQuery({ queryKey: adminKeys.delivery.list(query), queryFn: () => deliveryService.deliveries(query), placeholderData: keepPreviousData });
export const useAdminDelivery = (id: string | null) =>
  useQuery({ queryKey: adminKeys.delivery.one(id ?? ""), queryFn: () => deliveryService.delivery(id as string), enabled: !!id });
export const useAdminSplits = (status?: SplitStatus) =>
  useQuery({ queryKey: adminKeys.delivery.splits(status), queryFn: () => deliveryService.splits(status), placeholderData: keepPreviousData });

/** Every change refreshes the whole delivery tree, so counts and open rows stay true. */
export function useDeliveryChange<V, R>(run: (v: V) => Promise<R>) {
  const refresh = useRefresh();
  return useMutation({ mutationFn: run, onSuccess: () => void refresh() });
}
