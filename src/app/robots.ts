import type { MetadataRoute } from "next";

/**
 * app.kampmax.com is the signed-in app. Everything search engines should find
 * (blog, marketplace, services, jobs, events) is published on the main site, so
 * this host asks crawlers to stay out entirely, and advertises no sitemap.
 * The admin console is not named anywhere: robots.txt is public.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/" },
  };
}
