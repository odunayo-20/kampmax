// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { onAuthFailure, refreshAuth } from "@/lib/api-client";
import { getAccessToken, setAccessToken, setRememberedUser, getRememberedUser } from "@/lib/auth-storage";

const ada = { id: "u1", role: "student" } as never;

function respond(status: number, body: unknown = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: status >= 200 && status < 300, status, json: async () => body }),
  );
}

describe("refreshAuth", () => {
  const failed = vi.fn();
  let off: () => void;

  beforeEach(() => {
    failed.mockReset();
    off = onAuthFailure(failed) as unknown as () => void;
    setAccessToken("old");
    setRememberedUser(ada);
  });
  afterEach(() => {
    if (typeof off === "function") off();
    vi.unstubAllGlobals();
  });

  it.each([401, 403])("signs the user out on %i", async (status) => {
    respond(status);
    await expect(refreshAuth()).resolves.toBeNull();
    expect(getAccessToken()).toBeNull();
    expect(getRememberedUser()).toBeNull();
    expect(failed).toHaveBeenCalledTimes(1);
  });

  it.each([429, 500, 502, 503])("keeps the session on %i", async (status) => {
    respond(status);
    await expect(refreshAuth()).rejects.toThrow(String(status));
    expect(getAccessToken()).toBe("old");
    expect(getRememberedUser()).toEqual(ada);
    expect(failed).not.toHaveBeenCalled();
  });

  it("stores the new access token on success", async () => {
    respond(200, { data: { accessToken: "fresh" } });
    await expect(refreshAuth()).resolves.toBe("fresh");
    expect(getAccessToken()).toBe("fresh");
  });
});
