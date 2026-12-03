import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

async function runProxy(path: string) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_ADMIN_PATH", "k7x-ops-4291");
  const { proxy } = await import("../proxy");
  return proxy(new NextRequest(`https://kampmax.test${path}?x=1`));
}

describe("admin proxy", () => {
  it("serves the admin pages from the secret path", async () => {
    const res = await runProxy("/k7x-ops-4291/disputes");
    expect(res.headers.get("x-middleware-rewrite")).toContain("/admin/disputes?x=1");
  });

  it("serves the secret root", async () => {
    const res = await runProxy("/k7x-ops-4291");
    expect(res.headers.get("x-middleware-rewrite")).toContain("/admin?x=1");
  });

  it("answers 404 for a direct /admin request", async () => {
    for (const p of ["/admin", "/admin/users"]) {
      const res = await runProxy(p);
      expect(res.status).toBe(404);
    }
  });

  it("leaves other pages alone", async () => {
    const res = await runProxy("/marketplace");
    expect(res.headers.get("x-middleware-rewrite")).toBeNull();
    expect(res.status).toBe(200);
  });
});
