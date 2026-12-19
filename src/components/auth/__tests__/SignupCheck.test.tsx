// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useSignupCheck } from "@/lib/use-signup-check";

const post = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api-client", () => ({ apiClient: { post } }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  post.mockReset();
});

it("debounces signup checks and ignores a late reply for an old email", async () => {
  vi.useFakeTimers();
  let finish!: (value: unknown) => void;
  post.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  post.mockResolvedValueOnce({ data: { errors: {} } });
  const { result, rerender } = renderHook((email: string) => useSignupCheck({ email }), {
    initialProps: "a@gmail.com",
  });
  rerender("ab@gmail.com");
  expect(post).not.toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(650));
  expect(post).toHaveBeenCalledWith("/auth/signup-check", { email: "ab@gmail.com" });
  rerender("abc@gmail.com");
  await act(() => vi.advanceTimersByTimeAsync(650));
  await act(async () => { finish({ data: { errors: { email: "Taken" } } }); });
  expect(result.current.errors).toEqual({});
  expect(result.current.message).toBe("");
});

it("shows field errors and keeps signup usable when the service fails", async () => {
  vi.useFakeTimers();
  post.mockResolvedValueOnce({ data: { errors: { phone: "Taken", referralCode: "Invalid" } } });
  post.mockRejectedValueOnce(new Error("offline"));
  const { result, rerender } = renderHook((phone: string) =>
    useSignupCheck({ phone, referralCode: "KAMP-1234" }), { initialProps: "+2348031234567" });
  await act(() => vi.advanceTimersByTimeAsync(650));
  expect(result.current.errors).toEqual({ phone: "Taken", referralCode: "Invalid" });
  rerender("+2348031234568");
  await act(() => vi.advanceTimersByTimeAsync(650));
  expect(result.current.errors).toEqual({});
  expect(result.current.message).toContain("unavailable");
});
