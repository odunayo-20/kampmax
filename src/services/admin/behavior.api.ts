// ============================================================
// ADMIN BEHAVIOUR ANALYTICS - LIVE HTTP IMPLEMENTATION
// GET /analytics/admin/behavior/{overview,funnels,screens,content,search,sources,retention,health}
// The backend answers from daily rollups, so the response is used as is.
// ============================================================

import { apiClient } from "@/lib/api-client";
import type { BehaviorContentQuery, BehaviorFilter } from "@/types/behavior";
import type { AdminBehaviorService } from "./behavior.service";

const BASE = "/analytics/admin/behavior";

/** Builds the query string. `platform` is left out when it is "all" (the default). */
export function buildBehaviorQuery(
  filter: BehaviorFilter,
  content?: BehaviorContentQuery,
  { platform = true }: { platform?: boolean } = {}
): string {
  const p = new URLSearchParams();
  p.set("range", filter.range);
  if (filter.range === "custom") {
    if (filter.startDate) p.set("startDate", filter.startDate);
    if (filter.endDate) p.set("endDate", filter.endDate);
  }
  if (platform && filter.platform !== "all") p.set("platform", filter.platform);
  if (content) {
    p.set("type", content.type);
    p.set("sort", content.sort);
    p.set("minViews", String(content.minViews));
    if (content.limit) p.set("limit", String(content.limit));
  }
  return p.toString();
}

async function load<T>(path: string, qs: string): Promise<T> {
  const { data, error } = await apiClient.get<T>(`${BASE}/${path}?${qs}`);
  if (error) throw error;
  return data;
}

export function createApiBehaviorService(): AdminBehaviorService {
  return {
    overview: (f) => load("overview", buildBehaviorQuery(f)),
    funnels: (f) => load("funnels", buildBehaviorQuery(f)),
    screens: (f) => load("screens", buildBehaviorQuery(f)),
    content: (f, c) => load("content", buildBehaviorQuery(f, c, { platform: false })),
    // Search and retention are not split by platform on the backend.
    search: (f) => load("search", buildBehaviorQuery(f, undefined, { platform: false })),
    sources: (f) => load("sources", buildBehaviorQuery(f)),
    retention: (f) => load("retention", buildBehaviorQuery(f, undefined, { platform: false })),
    health: (f) => load("health", buildBehaviorQuery(f)),
  };
}
