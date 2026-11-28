"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Edit,
  Archive,
  RotateCcw,
  Trash2,
  Eye,
  EyeOff,
  Package,
  Tag,
  DollarSign,
  MapPin,
  Calendar,
  AlertTriangle,
  CheckCircle,
} from "lucide-react";
import { cn, formatNaira, timeAgo } from "@/lib/utils";
import { Button } from "@/components/ui";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ProductPublishBadge, getProductDisplayStatus } from "./product-meta";
import { useQuery } from "@tanstack/react-query";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { getProductSalesStatsApi } from "@/services/vendor-products";
import {
  marginOf,
  PRODUCT_ACTION_LABEL,
  PRODUCT_CONFIRM,
  productActions,
  productStatusHint,
  salesNote,
  stockText,
  type ProductAction,
} from "@/lib/vendor-products-view";
import type { Product } from "@/types";
import type { ProductPublishStatus } from "@/types/vendor-products";
import {
  ProductGallery,
  ProductInfoHeader,
  ProductSpecs,
  ProductDescription,
  VendorCard,
  CampusDelivery,
  getVariantGroups,
  getSpecs,
} from "@/components/marketplace";
import { EMPTY_CAMPUS, getCampuses } from "@/services/campus";
import { getVendorById } from "@/services/users";
import { getCategoryById, fetchCategories } from "@/services/categories";

interface ProductDetailProps {
  product: Product;
  onEdit: () => void;
  onPublish: () => void;
  onUnpublish: () => void;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
  onInventory: () => void;
}

export function ProductDetail({
  product,
  onEdit,
  onPublish,
  onUnpublish,
  onArchive,
  onRestore,
  onDelete,
  onInventory,
}: ProductDetailProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"preview" | "details" | "inventory">("preview");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const vendor = getVendorById(product.vendorId);
  const campus = getCampuses().find((c) => c.id === product.campusId) ?? EMPTY_CAMPUS;
  // Category names live in a fetched cache; load it so the id never shows through.
  const [, setCategoriesLoaded] = useState(false);
  useEffect(() => {
    fetchCategories({ limit: 100 }).then(() => setCategoriesLoaded(true));
  }, []);
  const category = getCategoryById(product.categoryId);

  const gallery = product.images.length > 0
    ? product.images
    : ["/placeholder-product.svg"];

  const variantGroups = getVariantGroups(product);
  const specs = getSpecs(product, campus?.name);

  const { publishStatus, stockStatus, availabilityStatus } = getProductDisplayStatus(product);

  const hasVariants = variantGroups.length > 0;
  const effectivePrice = product.price;
  const stock = stockText(product.stock, product.lowStockThreshold ?? 5);
  const soldOut = availabilityStatus === "sold" || stock.level === "out";
  const [asking, setAsking] = useState<"hide" | "archive" | "delete" | null>(null);
  const run: Record<ProductAction, () => void> = {
    publish: onPublish,
    hide: () => setAsking("hide"),
    restore: onRestore,
    archive: () => setAsking("archive"),
    delete: () => setAsking("delete"),
  };
  const actions = productActions(publishStatus);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="w-9 h-9 rounded-lg bg-kampmax-muted flex items-center justify-center">
            <ArrowLeft className="h-5 w-5 text-kampmax-text" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-kampmax-text truncate max-w-[300px]">{product.title}</h1>
            <div className="flex items-center gap-2 mt-1">
              <ProductPublishBadge status={publishStatus} />
              <StatusBadge variant={soldOut ? "error" : stock.level === "low" ? "warning" : "neutral"} label={stock.text} />
              {product.sku && (
                <span className="font-mono text-[11px] text-kampmax-text-secondary">{product.sku}</span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onInventory} className="gap-1.5">
            <Package className="h-3.5 w-3.5" />
            Inventory
          </Button>
          <Button variant="outline" size="sm" onClick={onEdit} className="gap-1.5">
            <Edit className="h-3.5 w-3.5" />
            Edit
          </Button>
        </div>
      </div>

      {/* What this state means, in the mobile app's words */}
      {(publishStatus !== "active" || soldOut) && (
        <div className={cn("rounded-lg border p-3 text-sm", publishStatus === "rejected" ? "border-error-200 bg-error-50 text-error-800" : "border-kampmax-border bg-kampmax-muted/50 text-kampmax-text-secondary")}>
          {productStatusHint(publishStatus, soldOut)}
        </div>
      )}

      {/* Tab Navigation */}
      <div className="border-b border-kampmax-border">
        <nav className="flex gap-1" role="tablist" aria-label="Product detail sections">
          <TabButton
            active={activeTab === "preview"}
            onClick={() => setActiveTab("preview")}
            label="As buyers see it"
            icon={<Eye className="h-4 w-4" />}
          />
          <TabButton
            active={activeTab === "details"}
            onClick={() => setActiveTab("details")}
            label="Details"
            icon={<Tag className="h-4 w-4" />}
          />
          <TabButton
            active={activeTab === "inventory"}
            onClick={() => setActiveTab("inventory")}
            label="Inventory"
            icon={<Package className="h-4 w-4" />}
          />
        </nav>
      </div>

      {/* Tab Panels */}
      {activeTab === "preview" && (
        <ProductPreview
          product={product}
          gallery={gallery}
          vendor={vendor}
          campus={campus}
          variantGroups={variantGroups}
          specs={specs}
          effectivePrice={effectivePrice}
          hasVariants={hasVariants}
          publishStatus={publishStatus}
          stockStatus={stockStatus}
          availabilityStatus={availabilityStatus}
          actions={actions}
          run={run}
        />
      )}

      {activeTab === "details" && (
        <ProductDetailsPanel product={product} category={category} vendor={vendor} campus={campus} />
      )}

      {activeTab === "inventory" && (
        <ProductInventorySummary product={product} stockStatus={stockStatus} />
      )}

      <ConfirmDialog
        open={!!asking}
        title={asking ? PRODUCT_CONFIRM[asking].title(product.title) : ""}
        body={asking ? PRODUCT_CONFIRM[asking].body : ""}
        confirmLabel={asking ? PRODUCT_CONFIRM[asking].confirm : ""}
        destructive
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          const kind = asking;
          setAsking(null);
          if (kind === "hide") onUnpublish();
          else if (kind === "archive") onArchive();
          else if (kind === "delete") onDelete();
        }}
      />
    </div>
  );
}

function TabButton({ active, onClick, label, icon }: { active: boolean; onClick: () => void; label: string; icon: React.ReactNode }) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors",
        active
          ? "border-kampmax-blue text-kampmax-blue"
          : "border-transparent text-kampmax-text-secondary hover:text-kampmax-text hover:border-kampmax-border"
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function ProductPreview({
  product,
  gallery,
  vendor,
  campus,
  variantGroups,
  specs,
  effectivePrice,
  hasVariants,
  publishStatus,
  stockStatus,
  availabilityStatus,
  actions,
  run,
}: {
  product: Product;
  gallery: string[];
  vendor: any;
  campus: any;
  variantGroups: any[];
  specs: any[];
  effectivePrice: number;
  hasVariants: boolean;
  publishStatus: ProductPublishStatus;
  stockStatus: string;
  availabilityStatus: Product["status"];
  actions: ProductAction[];
  run: Record<ProductAction, () => void>;
}) {
  const isSold = availabilityStatus === "sold";
  const isRemoved = availabilityStatus === "removed";
  const isUnavailable = isSold || isRemoved || publishStatus !== "active";
  const inStock = stockStatus !== "out_of_stock" && !isUnavailable;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-kampmax-border bg-white overflow-hidden">
        <ProductGallery
          images={gallery}
          title={product.title}
          hasDiscount={!!product.originalPrice && product.originalPrice > effectivePrice}
          discountPct={product.originalPrice && product.originalPrice > effectivePrice
            ? Math.round(((product.originalPrice - effectivePrice) / product.originalPrice) * 100)
            : 0}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          <ProductInfoHeader
            product={product}
            effectivePrice={effectivePrice}
            inStock={inStock}
            lowStock={stockStatus === "low_stock"}
            variantStock={product.stock ?? 0}
            isSold={isSold}
            isRemoved={isRemoved}
            hasDiscount={!!product.originalPrice && product.originalPrice > effectivePrice}
            discountPct={product.originalPrice && product.originalPrice > effectivePrice
              ? Math.round(((product.originalPrice - effectivePrice) / product.originalPrice) * 100)
              : 0}
          />

          {hasVariants && (
            <div className="bg-white rounded-xl border border-kampmax-border p-4">
              <h3 className="text-sm font-semibold text-kampmax-text mb-3">Options (as buyers see them)</h3>
              <div className="space-y-2">
                {variantGroups.map((group) => (
                  <div key={group.id}>
                    <label className="block text-xs font-medium text-kampmax-text-secondary mb-1">{group.name} {group.required && <span className="text-kampmax-error">*</span>}</label>
                    <select className="w-full px-3 py-2 rounded-lg border border-kampmax-border text-sm bg-white">
                      <option value="">Select {group.name}</option>
                      {group.options.map((opt: any) => (
                        <option key={opt.id} value={opt.id} disabled={!opt.available}>
                          {opt.value} {opt.priceModifier && `(+₦${opt.priceModifier.toLocaleString()})`}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          <ProductDescription description={product.description} />
          <ProductSpecs specs={specs} sku={product.sku} createdAt={product.createdAt} tags={product.tags} />
        </div>

        <div className="space-y-4">
          {/* The buttons used to do nothing; each one now runs its step, and hiding or removing asks first. */}
          <div className="bg-white rounded-xl border border-kampmax-border p-4 space-y-3">
            <h3 className="text-sm font-semibold text-kampmax-text">What you can do</h3>
            <div className="space-y-2">
              {actions.map((a, i) => (
                <Button
                  key={a}
                  variant={i === 0 && a !== "delete" ? "primary" : a === "delete" ? "destructive" : "outline"}
                  className="w-full justify-start gap-2"
                  onClick={run[a]}
                >
                  {PRODUCT_ACTION_LABEL[a]}
                </Button>
              ))}
            </div>
          </div>

          <ProductSalesCard product={product} />

          <VendorCard vendor={vendor} campusName={campus.name} productLocation={product.location} />
          <CampusDelivery
            campus={campus}
            productLocation={product.location}
            allowPickup={product.allowPickup}
            allowDelivery={product.allowDelivery}
            deliveryFee={product.deliveryFee}
          />
        </div>
      </div>
    </div>
  );
}

function ProductDetailsPanel({
  product,
  category,
  vendor,
  campus,
}: {
  product: Product;
  category: any;
  vendor: any;
  campus: any;
}) {
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-kampmax-border p-4 space-y-3">
        <h3 className="text-sm font-semibold text-kampmax-text">Product information</h3>
        <dl className="space-y-2 text-sm">
          <DetailRow label="SKU" value={product.sku ?? "—"} />
          <DetailRow label="Category" value={category?.name ?? "—"} />
          <DetailRow label="Condition" value={product.condition} />
          <DetailRow label="Price" value={formatNaira(product.price)} />
          {product.originalPrice && product.originalPrice > product.price && (
            <DetailRow label="Original price" value={formatNaira(product.originalPrice)} />
          )}
          <DetailRow label="Stock" value={stockText(product.stock, product.lowStockThreshold ?? 5).text} />
          <DetailRow label="Reserved" value={product.reservedStock?.toLocaleString("en-NG") ?? "0"} />
          <DetailRow label="Alert at" value={product.lowStockThreshold?.toString() ?? "5"} />
          {product.costPrice && <DetailRow label="Your cost (only you see this)" value={formatNaira(product.costPrice)} />}
          <DetailRow label="Options" value={product.hasVariants ? "Yes, each option has its own stock" : "No"} />
          <DetailRow label="Delivery" value={product.allowDelivery ? "Yes" : "No"} />
          <DetailRow label="Pickup" value={product.allowPickup ? "Yes" : "No"} />
          {product.deliveryFee && <DetailRow label="Delivery fee" value={formatNaira(product.deliveryFee)} />}
          <DetailRow label="Location" value={product.location ?? "—"} />
          <DetailRow label="Tags" value={product.tags?.join(", ") ?? "—"} />
        </dl>
      </div>

      <div className="bg-white rounded-xl border border-kampmax-border p-4 space-y-3">
        <h3 className="text-sm font-semibold text-kampmax-text">Status and dates</h3>
        <dl className="space-y-2 text-sm">
          <DetailRow label="Status" value={<ProductPublishBadge status={product.publishedStatus ?? "active"} />} />
          <DetailRow label="Created" value={timeAgo(product.createdAt)} />
          {product.updatedAt && <DetailRow label="Last updated" value={timeAgo(product.updatedAt)} />}
          {product.archivedAt && <DetailRow label="Archived" value={timeAgo(product.archivedAt)} />}
        </dl>
      </div>

      <div className="bg-white rounded-xl border border-kampmax-border p-4 space-y-3">
        <h3 className="text-sm font-semibold text-kampmax-text">Where and how it is doing</h3>
        <dl className="space-y-2 text-sm">
          <DetailRow label="Campus" value={campus?.name || "—"} />
          <DetailRow label="Views" value={product.viewCount?.toLocaleString("en-NG") ?? "0"} />
          <DetailRow label="Saved by" value={product.saveCount?.toLocaleString("en-NG") ?? "0"} />
          <DetailRow label="Sold" value={product.soldCount?.toLocaleString("en-NG") ?? "0"} />
          {product.rating && <DetailRow label="Rating" value={`${product.rating} (${product.ratingCount ?? 0} reviews)`} />}
        </dl>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
      <dt className="text-kampmax-text-secondary w-full sm:w-40">{label}</dt>
      <dd className="text-kampmax-text font-mono text-sm">{value}</dd>
    </div>
  );
}

function ProductInventorySummary({ product }: { product: Product; stockStatus: string }) {
  const threshold = product.lowStockThreshold ?? 5;
  const stock = stockText(product.stock, threshold);
  const unlimited = stock.level === "unlimited";
  const reserved = product.reservedStock ?? 0;
  const total = unlimited ? "No limit" : (product.stock ?? 0).toLocaleString("en-NG");
  const available = unlimited ? "No limit" : Math.max(0, (product.stock ?? 0) - reserved).toLocaleString("en-NG");

  return (
    <div className="space-y-4">
      {product.hasVariants && (
        <p className="rounded-lg border border-kampmax-border bg-kampmax-muted/50 p-3 text-sm text-kampmax-text-secondary">
          This product has options (like sizes or colours). Each option has its own stock. Change them from Edit; the
          numbers below are not used for buying.
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          ["In stock", total],
          ["Held for orders", reserved.toLocaleString("en-NG")],
          ["Can be bought", available],
        ].map(([label, value]) => (
          <div key={label} className="bg-white rounded-xl border border-kampmax-border p-4 text-center">
            <p className="text-xs font-medium text-kampmax-text-secondary">{label}</p>
            <p className="text-3xl font-bold text-kampmax-text mt-1">{value}</p>
          </div>
        ))}
      </div>
      <div className="bg-white rounded-xl border border-kampmax-border p-4 text-sm text-kampmax-text-secondary">
        {stock.text}
        {stock.level === "low" && `. You are alerted at ${threshold} or fewer.`}
      </div>
    </div>
  );
}

/** What this product has sold, the same numbers and note as the mobile app. Left out when they can't load. */
function ProductSalesCard({ product }: { product: Product }) {
  const stats = useQuery({ queryKey: ["vendor-products", "stats", product.id], queryFn: () => getProductSalesStatsApi(product.id), retry: false });
  const margin = marginOf(product.price, product.costPrice);
  if (!stats.data) return null;
  const s = stats.data;
  return (
    <div className="bg-white rounded-xl border border-kampmax-border p-4 space-y-3">
      <h3 className="text-sm font-semibold text-kampmax-text">Sales</h3>
      <div className="flex justify-between">
        <div>
          <p className="text-xl font-bold text-kampmax-text">{s.unitsSold.toLocaleString("en-NG")}</p>
          <p className="text-xs text-kampmax-text-secondary">
            {s.unitsSold === 1 ? "unit sold" : "units sold"}
            {s.orders > 0 ? ` in ${s.orders === 1 ? "1 order" : `${s.orders} orders`}` : ""}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xl font-bold text-kampmax-text">{formatNaira(s.revenue)}</p>
          <p className="text-xs text-kampmax-text-secondary">in sales</p>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-center text-xs">
        {[
          ["Last 30 days", `${s.last30Days.units} sold`],
          ["On the way", String(s.inProgressUnits)],
          ["Saved by", String(s.savedBy)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg bg-kampmax-muted/50 p-2">
            <dt className="text-kampmax-text-secondary">{label}</dt>
            <dd className="font-semibold text-kampmax-text">{value}</dd>
          </div>
        ))}
      </dl>
      {margin && <p className="text-xs text-kampmax-text-secondary">You keep {formatNaira(margin.amount)} ({margin.percent}%) on each sale before Kampmax fees.</p>}
      <p className="text-xs text-kampmax-text-secondary">{salesNote(s, (iso) => timeAgo(iso))}</p>
      <p className="text-xs text-kampmax-text-secondary">Sales count delivered orders, before delivery fees and Kampmax fees.</p>
    </div>
  );
}
