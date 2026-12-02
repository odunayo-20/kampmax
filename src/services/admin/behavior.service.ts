import type {
  BehaviorContent,
  BehaviorContentQuery,
  BehaviorFilter,
  BehaviorFunnels,
  BehaviorHealth,
  BehaviorOverview,
  BehaviorRetention,
  BehaviorScreens,
  BehaviorSearch,
  BehaviorSources,
} from "@/types/behavior";

// ------------------------------------------------------------
// CONTRACT: /analytics/admin/behavior/* (permission analytics.behavior.read).
// Every call rejects with the API error message so a tab can show it and retry.
// ------------------------------------------------------------

export interface AdminBehaviorService {
  overview(filter: BehaviorFilter): Promise<BehaviorOverview>;
  funnels(filter: BehaviorFilter): Promise<BehaviorFunnels>;
  screens(filter: BehaviorFilter): Promise<BehaviorScreens>;
  content(filter: BehaviorFilter, query: BehaviorContentQuery): Promise<BehaviorContent>;
  search(filter: BehaviorFilter): Promise<BehaviorSearch>;
  sources(filter: BehaviorFilter): Promise<BehaviorSources>;
  retention(filter: BehaviorFilter): Promise<BehaviorRetention>;
  health(filter: BehaviorFilter): Promise<BehaviorHealth>;
}
