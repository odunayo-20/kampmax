import { apiClient } from "@/lib/api-client";
import type { OccasionItem } from "@/lib/occasions";

/** The signed-in person's latest notifications, raw (the card needs each one's `data.kind`). GET /notifications */
export async function fetchOccasionCandidates(): Promise<OccasionItem[]> {
  const { data, error } = await apiClient.get<{ items?: OccasionItem[] }>("/notifications?limit=20");
  if (error || !data || !Array.isArray(data.items)) {
    throw new Error(error?.message || "Could not load your messages.");
  }
  return data.items;
}
