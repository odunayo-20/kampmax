import { describe, expect, it, vi } from "vitest";
import { fetchProducts, fetchProductById, mapBackendProductToFrontend, type BackendProductListItem } from "../products";

const raw = (over: Partial<BackendProductListItem> = {}): BackendProductListItem => ({
  id: "p1",
  vendorId: "v1",
  categoryId: "c1",
  campusId: "k1",
  name: "Desk lamp",
  slug: "desk-lamp",
  description: null,
  type: "PHYSICAL",
  condition: "NEW",
  price: 2500,
  compareAtPrice: null,
  stockQuantity: 3,
  sku: null,
  status: "ACTIVE",
  images: [],
  createdAt: "2026-01-01T00:00:00Z",
  ...over,
});

describe("mapBackendProductToFrontend sponsored flag", () => {
  it("carries a boosted product's sponsored flag", () => {
    expect(mapBackendProductToFrontend(raw({ sponsored: true })).sponsored).toBe(true);
  });

  it("leaves it unset for a normal product", () => {
    expect(mapBackendProductToFrontend(raw()).sponsored).toBeUndefined();
    expect(mapBackendProductToFrontend(raw({ sponsored: false })).sponsored).toBeUndefined();
  });
});

const get = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api-client", () => ({ apiClient: { get } }));

it("does not publish cached catalogue items when visibility cannot be checked", async () => {
  get.mockResolvedValueOnce({
    data: { items: [raw()], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } },
    error: null,
  });
  expect((await fetchProducts({ vendorId: "v1" })).data).toHaveLength(1);
  get.mockResolvedValue({ data: null, error: { status: 503 } });
  expect((await fetchProducts()).data).toEqual([]);
  expect((await fetchProductById("p1")).data).toBeNull();
});
