import { beforeEach, describe, expect, it, vi } from "vitest";

const getMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api-client", () => ({ apiClient: { get: getMock } }));

import { buildBehaviorQuery, createApiBehaviorService } from "../behavior.api";

const base = { range: "last30d", platform: "all" } as const;

describe("buildBehaviorQuery", () => {
  it("sends only the preset for the default filter", () => {
    expect(buildBehaviorQuery(base)).toBe("range=last30d");
  });

  it("adds the platform when one is chosen", () => {
    expect(buildBehaviorQuery({ ...base, platform: "ios" })).toBe("range=last30d&platform=ios");
  });

  it("sends custom dates only with a custom range", () => {
    expect(buildBehaviorQuery({ ...base, range: "custom", startDate: "2026-11-01", endDate: "2026-11-10" })).toBe(
      "range=custom&startDate=2026-11-01&endDate=2026-11-10"
    );
    expect(buildBehaviorQuery({ ...base, startDate: "2026-11-01", endDate: "2026-11-10" })).toBe("range=last30d");
  });

  it("adds the content options and can leave the platform out", () => {
    const qs = buildBehaviorQuery(
      { ...base, platform: "web" },
      { type: "job", sort: "quiet", minViews: 5, limit: 50 },
      { platform: false }
    );
    expect(qs).toBe("range=last30d&type=job&sort=quiet&minViews=5&limit=50");
  });
});

describe("createApiBehaviorService", () => {
  const service = createApiBehaviorService();

  beforeEach(() => vi.clearAllMocks());

  it("calls each endpoint and returns the data as is", async () => {
    getMock.mockResolvedValue({ data: { ok: true }, error: null });
    const filter = { ...base, platform: "android" } as const;
    await service.overview(filter);
    await service.funnels(filter);
    await service.screens(filter);
    await service.sources(filter);
    await service.health(filter);
    const urls = getMock.mock.calls.map((c) => c[0]);
    expect(urls).toEqual([
      "/analytics/admin/behavior/overview?range=last30d&platform=android",
      "/analytics/admin/behavior/funnels?range=last30d&platform=android",
      "/analytics/admin/behavior/screens?range=last30d&platform=android",
      "/analytics/admin/behavior/sources?range=last30d&platform=android",
      "/analytics/admin/behavior/health?range=last30d&platform=android",
    ]);
  });

  it("does not send a platform to the endpoints that are not split by platform", async () => {
    getMock.mockResolvedValue({ data: {}, error: null });
    const filter = { ...base, platform: "ios" } as const;
    await service.search(filter);
    await service.retention(filter);
    await service.content(filter, { type: "product", sort: "views", minViews: 10 });
    const urls = getMock.mock.calls.map((c) => c[0] as string);
    expect(urls.every((u) => !u.includes("platform="))).toBe(true);
    expect(urls[2]).toBe("/analytics/admin/behavior/content?range=last30d&type=product&sort=views&minViews=10");
  });

  it("returns the website landing pages and referrers beside the sources", async () => {
    const payload = {
      sources: [{ source: "search", sessions: 4, converted: 1, conversionRate: 25 }],
      landing: [{ page: "/blog/[slug]", sessions: 3, converted: 1, conversionRate: 33.3 }],
      referrers: [{ host: "google.com", sessions: 2 }],
    };
    getMock.mockResolvedValue({ data: payload, error: null });
    const out = await service.sources({ ...base, platform: "web" });
    expect(out.landing[0].page).toBe("/blog/[slug]");
    expect(out.referrers).toEqual([{ host: "google.com", sessions: 2 }]);
    expect(getMock.mock.calls[0][0]).toBe("/analytics/admin/behavior/sources?range=last30d&platform=web");
  });

  it("rejects with the API error so a tab can show it", async () => {
    const error = Object.assign(new Error("Missing required permissions: analytics.behavior.read"), { status: 403 });
    getMock.mockResolvedValue({ data: null, error });
    await expect(service.overview(base)).rejects.toThrow("analytics.behavior.read");
  });
});
