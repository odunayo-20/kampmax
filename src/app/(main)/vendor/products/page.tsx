"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { vendorProductKeys } from "@/lib/query-keys";
import { updateVendorProductApi } from "@/services/vendor-products";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { getRefusalMessage } from "@/lib/error-messages";
import { filterFromParams, PRODUCT_CONFIRM, type ProductListFilter } from "@/lib/vendor-products-view";
import {
  useArchiveProduct,
  useDeleteProduct,
  usePublishProduct,
  useRestoreProduct,
  useVendorProductCategories,
  useVendorProductCounts,
  useVendorProductList,
} from "@/hooks/use-vendor-products";
import { ProductHeader } from "@/components/vendor-products/ProductHeader";
import { ProductToolbar } from "@/components/vendor-products/ProductToolbar";
import { ProductFilters } from "@/components/vendor-products/ProductFilters";
import { ProductsTable } from "@/components/vendor-products/ProductsTable";
import { ProductGrid } from "@/components/vendor-products/ProductGrid";
import { ProductPagination } from "@/components/vendor-products/ProductPagination";
import { BulkActions } from "@/components/vendor-products/BulkActions";
import type { Product } from "@/types";
import type { ProductStockStatus, ProductSortField } from "@/types/vendor-products";

const PAGE_SIZE = 20;

const EMPTY_COUNTS: Record<ProductListFilter, number> = {
  all: 0,
  active: 0,
  draft: 0,
  sold_out: 0,
  pending_review: 0,
  rejected: 0,
  archived: 0,
};

const STOCK_PARAMS: ProductStockStatus[] = ["in_stock", "low_stock", "out_of_stock"];

/** Archiving and deleting are asked about first, in the words the product page uses too. */
const CONFIRM = { archive: PRODUCT_CONFIRM.archive, delete: PRODUCT_CONFIRM.delete };

export default function VendorProductsPage() {
  return (
    <Suspense fallback={null}>
      <VendorProductsContent />
    </Suspense>
  );
}

/** `?status=` and `?stockStatus=` (from the dashboard) open the list already filtered. */
function VendorProductsContent() {
  const router = useRouter();
  const params = useSearchParams();
  const stockParam = params.get("stockStatus") as ProductStockStatus | null;

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<ProductSortField>("newest");
  const [statusFilter, setStatusFilter] = useState<ProductListFilter>(() => filterFromParams(params) ?? "all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<ProductStockStatus | "all">(stockParam && STOCK_PARAMS.includes(stockParam) ? stockParam : "all");
  const [asking, setAsking] = useState<{ kind: keyof typeof CONFIRM; product: Product } | null>(null);
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");

  const [actionError, setActionError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const listQuery = useVendorProductList({
    search,
    status: statusFilter,
    categoryId: categoryFilter === "all" ? undefined : categoryFilter,
    stockStatus: stockFilter === "all" ? undefined : stockFilter,
    minPrice: priceMin ? Number(priceMin) : undefined,
    maxPrice: priceMax ? Number(priceMax) : undefined,
    sort,
    page,
    pageSize: PAGE_SIZE,
  });
  const countsQuery = useVendorProductCounts();
  const categoriesQuery = useVendorProductCategories();

  const publish = usePublishProduct();
  const archive = useArchiveProduct();
  const restore = useRestoreProduct();
  const remove = useDeleteProduct();

  const products = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;
  const totalPages = listQuery.data?.totalPages ?? 1;
  const categories = categoriesQuery.data ?? [];
  const statusCounts = countsQuery.data ?? EMPTY_COUNTS;
  const client = useQueryClient();
  const handover = useMutation({
    mutationFn: async (value: string) => {
      for (const id of selectedIds) await updateVendorProductApi(id, { handover: value });
    },
    onSettled: () => client.invalidateQueries({ queryKey: vendorProductKeys.all }),
  });
  const bulkActionLoading = handover.isPending ||
    publish.isPending || archive.isPending || restore.isPending || remove.isPending;
  const loadError =
    actionError ?? (listQuery.isError ? "Couldn't load your products." : null);

  const runAction = async (fn: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await fn();
    } catch (err) {
      setActionError(getRefusalMessage(err));
    } finally {
      setSelectedIds([]);
    }
  };

  const selectedProducts = () => products.filter((p) => selectedIds.includes(p.id));

  const handleBulkPublish = () =>
    runAction(async () => {
      for (const p of selectedProducts()) {
        if (p.publishedStatus === "active") continue;
        await publish.mutateAsync({ id: p.id, status: "active" });
      }
    });

  const handleBulkUnpublish = () =>
    runAction(async () => {
      for (const p of selectedProducts()) {
        if (p.publishedStatus === "active") await publish.mutateAsync({ id: p.id, status: "inactive" });
      }
    });

  const handleBulkArchive = () =>
    runAction(async () => {
      for (const p of selectedProducts()) {
        if (p.publishedStatus !== "archived") await archive.mutateAsync(p);
      }
    });

  const rowActions = {
    // The menu shows Publish for drafts and Unpublish for live products. Unpublish
    // goes to "inactive", which is stored as a draft on the backend.
    onTogglePublish: (p: Product) =>
      runAction(() =>
        publish.mutateAsync({ id: p.id, status: p.publishedStatus === "active" ? "inactive" : "active" })
      ),
    onArchive: (p: Product) => setAsking({ kind: "archive", product: p }),
    onRestore: (p: Product) => runAction(() => restore.mutateAsync(p)),
    onDelete: (p: Product) => setAsking({ kind: "delete", product: p }),
  };

  return (
    <div className="space-y-4">
      <ProductHeader totalCount={listQuery.isPending ? undefined : total} onAddProduct={() => router.push("/vendor/products/new")} />

      {/* The three numbers the mobile list opens with; each one filters the list. */}
      <div className="grid grid-cols-3 gap-3">
        {([["active", "Live"], ["sold_out", "Sold out"], ["draft", "Drafts"]] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => { setStatusFilter(id); setPage(1); }}
            aria-pressed={statusFilter === id}
            className={
              id === "sold_out" && statusCounts.sold_out > 0
                ? "rounded-xl border border-error-200 bg-error-50 p-3 text-left"
                : "rounded-xl border border-kampmax-border bg-white p-3 text-left hover:border-primary-300"
            }
          >
            <span className={id === "sold_out" && statusCounts.sold_out > 0 ? "block text-xl font-bold text-error-600" : "block text-xl font-bold text-kampmax-text"}>
              {countsQuery.isPending ? "–" : statusCounts[id]}
            </span>
            <span className="block text-xs text-kampmax-text-secondary">{label}</span>
          </button>
        ))}
      </div>

      {loadError && (
        <p className="text-sm text-error-600" role="alert">{loadError}</p>
      )}

      {!!selectedIds.length && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border p-3 text-sm">
          <strong>Pay on Delivery ({selectedIds.length})</strong>
          {["both", "off"].map(value => <button key={value} className="rounded-lg border px-3 py-2" disabled={bulkActionLoading}
            onClick={() => void runAction(() => handover.mutateAsync(value))}>{value === "both" ? "Enable" : "Disable"}</button>)}
        </div>
      )}
      <ProductToolbar
        searchValue={search}
        onSearchChange={setSearch}
        sortValue={sort}
        onSortChange={(v) => { setSort(v as ProductSortField); setPage(1); }}
        hasActiveFilters={
          statusFilter !== "all" ||
          categoryFilter !== "all" ||
          stockFilter !== "all" ||
          Boolean(priceMin) ||
          Boolean(priceMax)
        }
        onClearFilters={() => {
          setStatusFilter("all");
          setCategoryFilter("all");
          setStockFilter("all");
          setPriceMin("");
          setPriceMax("");
          setPage(1);
        }}
      />

      <ProductFilters
        statusFilter={statusFilter}
        onStatusChange={(v) => { setStatusFilter(v); setPage(1); }}
        categoryFilter={categoryFilter}
        onCategoryChange={(v) => { setCategoryFilter(v); setPage(1); }}
        stockFilter={stockFilter}
        onStockChange={(v) => { setStockFilter(v); setPage(1); }}
        priceMin={priceMin}
        onPriceMinChange={setPriceMin}
        priceMax={priceMax}
        onPriceMaxChange={setPriceMax}
        categories={categories}
        statusCounts={statusCounts}
      />

      {listQuery.isPending ? (
        <div className="space-y-2" aria-busy="true" aria-label="Loading products">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg border border-kampmax-border bg-kampmax-muted/50" />
          ))}
        </div>
      ) : (
      <>
      <div className="hidden md:block">
        <ProductsTable
          products={products}
          categoryNames={Object.fromEntries(categories.map((c) => [c.id, c.name]))}
          onView={(p) => router.push(`/vendor/products/${p.id}`)}
          onEdit={(p) => router.push(`/vendor/products/${p.id}/edit`)}
          {...rowActions}
          bulkAction={{
            selectedIds,
            onSelectAll: (checked) => setSelectedIds(checked ? products.map((p) => p.id) : []),
            onSelectionChange: setSelectedIds,
            onBulkPublish: handleBulkPublish,
            onBulkUnpublish: handleBulkUnpublish,
            onBulkArchive: handleBulkArchive,
          }}
        />
      </div>

      <div className="md:hidden">
        <ProductGrid
          products={products}
          onView={(p) => router.push(`/vendor/products/${p.id}`)}
          onEdit={(p) => router.push(`/vendor/products/${p.id}/edit`)}
          {...rowActions}
        />
      </div>

      <ProductPagination
        page={page}
        totalPages={totalPages}
        total={total}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
      </>
      )}

      <ConfirmDialog
        open={!!asking}
        title={asking ? CONFIRM[asking.kind].title(asking.product.title) : ""}
        body={asking ? CONFIRM[asking.kind].body : ""}
        confirmLabel={asking ? CONFIRM[asking.kind].confirm : ""}
        destructive
        pending={archive.isPending || remove.isPending}
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          if (!asking) return;
          const { kind, product } = asking;
          setAsking(null);
          void runAction(() => (kind === "archive" ? archive.mutateAsync(product) : remove.mutateAsync(product)));
        }}
      />

      <BulkActions
        selectedCount={selectedIds.length}
        onBulkPublish={handleBulkPublish}
        onBulkUnpublish={handleBulkUnpublish}
        onBulkArchive={handleBulkArchive}
        onClearSelection={() => setSelectedIds([])}
        disabled={bulkActionLoading}
      />
    </div>
  );
}