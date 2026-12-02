// Shapes returned by GET /analytics/admin/behavior/* (backend: modules/behavior-analytics).

export type BehaviorRangePreset = "today" | "yesterday" | "last7d" | "last30d" | "last90d" | "custom";
export type BehaviorPlatform = "all" | "ios" | "android" | "web";
export type BehaviorContentSort = "views" | "rate" | "quiet";
export type BehaviorContentType =
  | "product"
  | "job"
  | "gig"
  | "service"
  | "event"
  | "accommodation"
  | "blog"
  | "store"
  | "campus";

/** What the header controls choose; every tab reads the same filter. */
export interface BehaviorFilter {
  range: BehaviorRangePreset;
  /** YYYY-MM-DD, only with range "custom". */
  startDate?: string;
  endDate?: string;
  platform: BehaviorPlatform;
}

export interface BehaviorContentQuery {
  type: BehaviorContentType;
  sort: BehaviorContentSort;
  minViews: number;
  limit?: number;
}

export interface DayRange {
  from: string;
  to: string;
}

export type FreshnessStatus = "ok" | "stale" | "no_data";

export interface BehaviorFreshness {
  status: FreshnessStatus;
  lastEventAt: string | null;
  lastRollupAt: string | null;
}

export interface BehaviorOverview {
  range: DayRange;
  platform: BehaviorPlatform;
  freshness: BehaviorFreshness;
  totals: {
    sessions: number;
    events: number;
    avgDailyUsers: number;
    previous: { sessions: number; events: number; avgDailyUsers: number };
  };
  series: { day: string; sessions: number; users: number }[];
  platforms: { platform: string; sessions: number; events: number }[];
}

export interface BehaviorFunnelStep {
  label: string;
  sessions: number;
  fromPrevious: number;
  fromStart: number;
}

export interface BehaviorFunnel {
  key: string;
  label: string;
  steps: BehaviorFunnelStep[];
  conversion: number;
  previousConversion: number;
  biggestDropStep: number | null;
}

export interface BehaviorFunnels {
  range: DayRange;
  platform: BehaviorPlatform;
  funnels: BehaviorFunnel[];
}

export interface BehaviorScreens {
  range: DayRange;
  platform: BehaviorPlatform;
  screens: { screen: string; views: number; sessions: number; exits: number; exitRate: number }[];
  flows: { from: string; to: string; count: number }[];
  clicks: { screen: string; element: string; clicks: number; sessions: number }[];
}

export interface BehaviorContentItem {
  id: string;
  title: string | null;
  views: number;
  viewers: number;
  actions: Record<string, number>;
  primaryCount: number;
  actionRate: number;
}

export interface BehaviorContent {
  range: DayRange;
  type: BehaviorContentType;
  primaryAction: string | null;
  byType: { type: string; views: number }[];
  items: BehaviorContentItem[];
}

export interface BehaviorSearchRow {
  q: string;
  searches: number;
  zeroResults: number;
  clicks: number;
}

export interface BehaviorSearch {
  range: DayRange;
  totals: { searches: number; zeroResultRate: number; clickRate: number };
  top: BehaviorSearchRow[];
  zeroResults: BehaviorSearchRow[];
  noClick: BehaviorSearchRow[];
}

export interface BehaviorSources {
  range: DayRange;
  platform: BehaviorPlatform;
  sources: { source: string; sessions: number; converted: number; conversionRate: number }[];
  /** Website only, ignores the platform filter: first pages of visits (route templates). */
  landing: { page: string; sessions: number; converted: number; conversionRate: number }[];
  /** Website only, ignores the platform filter: other websites that sent visitors (hostnames). */
  referrers: { host: string; sessions: number }[];
}

export interface BehaviorCohort {
  day: string;
  size: number;
  d1: number | null;
  d7: number | null;
  d30: number | null;
}

export interface BehaviorRetention {
  range: DayRange;
  averages: { d1: number | null; d7: number | null; d30: number | null };
  cohorts: BehaviorCohort[];
}

export interface BehaviorHealth {
  range: DayRange;
  platform: BehaviorPlatform;
  freshness: BehaviorFreshness;
  rawRetentionDays: number;
  errors: { name: string; place: string; detail: string; events: number; sessions: number }[];
  ingest: { outcome: string; count: number }[];
  volume: { name: string; events: number }[];
}
