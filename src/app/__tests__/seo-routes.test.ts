import { describe, expect, it } from "vitest";
import robots from "../robots";
import sitemap from "../sitemap";

describe("robots.txt", () => {
  const config = robots();

  it("blocks the whole app host with one rule, since public pages live on the main site", () => {
    expect(config.rules).toEqual({ userAgent: "*", disallow: "/" });
    expect(config.sitemap).toBeUndefined();
  });

  it("never names the admin console", () => {
    expect(JSON.stringify(config).toLowerCase()).not.toContain("admin");
  });
});

describe("root sitemap", () => {
  it("lists the public hubs with absolute URLs", () => {
    const urls = sitemap().map((e) => e.url);
    expect(urls.every((u) => /^https?:\/\//.test(u))).toBe(true);
    expect(urls.some((u) => u.endsWith("/blog"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/marketplace"))).toBe(true);
    expect(urls.some((u) => u.includes("/admin"))).toBe(false);
  });
});
