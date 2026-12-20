"use client";

import { canCollect, rules, toggleStation } from "@/lib/fulfillment";
import { useQuery } from "@tanstack/react-query";
import { fetchMyStoreApi } from "@/services/vendor-dashboard";
import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Image,
  Upload,
  Trash2,
  Plus,
  GripVertical,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  CheckCircle,
  Package,
  Tag,
  DollarSign,
  Settings,
  Globe,
  Eye,
  EyeOff,
  Check,
} from "lucide-react";
import { cn, formatNaira } from "@/lib/utils";
import { Button } from "@/components/ui";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { ProductVariantGroup, ProductVariant, ProductVariantOption } from "@/types";
import { uploadFileDirect } from "@/services/media";
import { getCategoriesForVendorApi, getCampusesForVendorApi } from "@/services/vendor-products";
import type { Product, ProductCondition } from "@/types";
import { useUnsavedChangesWarning } from "./useUnsavedChanges";

function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn("w-full px-3 py-2.5 rounded-lg border border-kampmax-border text-sm resize-none focus:outline-none focus:border-kampmax-blue focus:ring-1 focus:ring-kampmax-blue/20", className)} {...props} />;
}

function Label({ className, children, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("block text-xs font-medium text-kampmax-text-secondary mb-1.5", className)} {...props}>{children}</label>;
}

function Checkbox({ className, checked, onChange, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input type="checkbox" className={cn("h-4 w-4 rounded border-kampmax-border text-kampmax-blue focus:ring-kampmax-blue/20", className)} checked={checked} onChange={onChange} {...props} />;
}

function Switch({ className, checked, onChange, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={cn("relative inline-flex items-center cursor-pointer", className)}>
      <input
        type="checkbox"
        className="sr-only peer"
        checked={checked}
        onChange={onChange}
        {...props}
      />
      <div className={cn("w-11 h-6 rounded-full peer-focus:ring-2 peer-focus:ring-kampmax-blue peer-focus:ring-offset-2 transition-colors", checked ? "bg-kampmax-blue" : "bg-kampmax-border")} />
      <span className={cn("absolute left-1 top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full shadow transition-transform", checked ? "translate-x-5" : "translate-x-0")} />
    </label>
  );
}

interface ProductFormProps {
  initialData?: Product;
  onSave: (data: ProductFormData) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

export interface ProductFormData {
  title: string;
  description: string;
  price: number;
  originalPrice?: number;
  categoryId: string;
  campusId: string;
  condition: ProductCondition;
  images: string[];
  location?: string;
  tags: string[];
  stock: number;
  lowStockThreshold: number;
  costPrice?: number;
  sku?: string;
  hasVariants: boolean;
  variants?: ProductVariant[];
  variantGroups?: ProductVariantGroup[];
  publishedStatus: "draft" | "pending_review" | "active" | "inactive" | "rejected" | "archived";
  allowDelivery: boolean;
  allowPickup: boolean;
  stationIds: string[];
  handover: string;
  deliveryFee?: number;
}

const CONDITIONS: ProductCondition[] = ["New", "Used", "Fair"];

const isPlaceholder = (src: string) => src.includes("placeholder-product");
const initialImages = (p?: Product) => (p?.images ?? []).filter((src) => !isPlaceholder(src));

/** Field ids in page order, so the first error is the first one scrolled to. */
const FIELD_ORDER: (keyof ProductFormData)[] = [
  "title", "description", "categoryId", "campusId", "price", "originalPrice", "stock", "sku", "images",
];

const PUBLISH_STATUS_OPTIONS = [
  { value: "draft", label: "Draft" },
  { value: "active", label: "Active (Visible on storefront)" },
  { value: "inactive", label: "Inactive (Hidden)" },
] as const;

function SectionHeader({ title, icon: Icon, children }: { title: string; icon: React.ElementType; children?: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="border border-kampmax-border rounded-xl bg-white">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-4"
        aria-expanded={open}
      >
        <div className="flex items-center gap-3">
          <Icon className="h-5 w-5 text-kampmax-blue" />
          <h3 className="text-sm font-semibold text-kampmax-text">{title}</h3>
        </div>
        <ChevronDown className={cn("h-4 w-4 text-kampmax-text-secondary transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="px-4 pb-4 border-t border-kampmax-border">{children}</div>}
    </div>
  );
}

function DragHandle() {
  return (
    <button type="button" className="p-1 text-kampmax-text-secondary hover:text-kampmax-text" aria-label="Drag to reorder">
      <GripVertical className="h-5 w-5" />
    </button>
  );
}

export function ProductForm({ initialData, onSave, onCancel, isLoading }: ProductFormProps) {
  const router = useRouter();
  const isEditing = !!initialData;

  const store = useQuery({ queryKey: ["vendor", "store"], queryFn: async () => {
    const result = await fetchMyStoreApi();
    if (!result.store) throw new Error("Could not load pickup stations");
    return result.store;
  } });
  const stations = (store.data?.delivery.stations ?? []).filter(canCollect);
  const [formData, setFormData] = useState<ProductFormData>({
    title: initialData?.title ?? "",
    description: initialData?.description ?? "",
    price: initialData?.price ?? 0,
    originalPrice: initialData?.originalPrice,
    categoryId: initialData?.categoryId ?? "",
    campusId: initialData?.campusId ?? "rugipo",
    condition: initialData?.condition ?? "New",
    images: initialImages(initialData),
    location: initialData?.location ?? "",
    tags: initialData?.tags ?? [],
    stock: initialData?.stock ?? 1,
    lowStockThreshold: initialData?.lowStockThreshold ?? 5,
    costPrice: initialData?.costPrice,
    sku: initialData?.sku?.toUpperCase() ?? "",
    hasVariants: initialData?.hasVariants ?? false,
    variants: initialData?.variants ? [...initialData.variants] : [],
    variantGroups: initialData?.variantGroups ? [...initialData.variantGroups] : [],
    publishedStatus: (initialData?.publishedStatus as ProductFormData["publishedStatus"]) ?? "draft",
    allowDelivery: initialData?.allowDelivery ?? true,
    allowPickup: initialData?.allowPickup ?? true,
    stationIds: initialData?.stationIds ?? [],
    handover: initialData?.handover ?? "inherit",
    deliveryFee: initialData?.deliveryFee,
  });

  const [errors, setErrors] = useState<Partial<Record<keyof ProductFormData, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<keyof ProductFormData, boolean>>>({});
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [campuses, setCampuses] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    getCategoriesForVendorApi().then(setCategories).catch(() => {});
    getCampusesForVendorApi().then(setCampuses).catch(() => {});
  }, []);
  const [imageErrors, setImageErrors] = useState<string[]>([]);
  const [uploadingCount, setUploadingCount] = useState(0);

  const imagesRef = useRef(formData.images);
  useEffect(() => {
    imagesRef.current = formData.images;
  }, [formData.images]);

  useEffect(() => {
    return () => {
      imagesRef.current.forEach((img) => {
        if (img.startsWith("blob:")) {
          URL.revokeObjectURL(img);
        }
      });
    };
  }, []);

  const [initialForm] = useState(formData);
  const isDirty = formChanged(formData, initialForm);
  useUnsavedChangesWarning(isDirty);

  function formChanged(current: ProductFormData, init: ProductFormData) {
    return (
      current.title !== init.title ||
      current.description !== init.description ||
      current.price !== init.price ||
      current.originalPrice !== init.originalPrice ||
      current.categoryId !== init.categoryId ||
      current.campusId !== init.campusId ||
      current.condition !== init.condition ||
      JSON.stringify(current.images) !== JSON.stringify(init.images) ||
      current.location !== init.location ||
      JSON.stringify(current.tags) !== JSON.stringify(init.tags) ||
      current.stock !== init.stock ||
      current.lowStockThreshold !== init.lowStockThreshold ||
      current.costPrice !== init.costPrice ||
      current.sku !== init.sku ||
      current.hasVariants !== init.hasVariants ||
      JSON.stringify(current.variants) !== JSON.stringify(init.variants) ||
      JSON.stringify(current.variantGroups) !== JSON.stringify(init.variantGroups) ||
      current.publishedStatus !== init.publishedStatus ||
      current.allowDelivery !== init.allowDelivery ||
      current.allowPickup !== init.allowPickup ||
      current.handover !== init.handover || current.stationIds.join() !== init.stationIds.join() ||
      current.deliveryFee !== init.deliveryFee
    );
  }

  const validate = useCallback(() => {
    const newErrors: Partial<Record<keyof ProductFormData, string>> = {};
    if (!formData.title.trim()) newErrors.title = "Product name is required";
    if (!formData.price || formData.price <= 0) newErrors.price = "Valid price is required";
    if (!formData.categoryId) newErrors.categoryId = "Category is required";
    if (!formData.campusId) newErrors.campusId = "Campus is required";
    if (!formData.images.length) newErrors.images = "Add at least one product image";
    if (formData.stock === undefined || formData.stock < 0) newErrors.stock = "Stock quantity is required";
    if (formData.publishedStatus === "active" && !formData.description.trim()) {
      newErrors.description = "Description is required to publish";
    }
    if (formData.originalPrice !== undefined && formData.originalPrice < formData.price) {
      newErrors.originalPrice = "Original price can't be lower than the price";
    }
    if (formData.sku && !/^[A-Z0-9-]+$/.test(formData.sku)) {
      newErrors.sku = "SKU must contain only uppercase letters, numbers, and hyphens";
    }
    setErrors(newErrors);
    return newErrors;
  }, [formData]);

  // Option stock is separate from the product's own stock, so a mismatch is a
  // heads-up, not an error.
  const stockMismatchWarnings = formData.hasVariants
    ? (formData.variantGroups ?? []).flatMap((g) => {
        const counted = g.options.filter((o) => o.stock !== undefined);
        if (counted.length === 0) return [];
        const total = counted.reduce((sum, o) => sum + (o.stock ?? 0), 0);
        return total !== formData.stock
          ? [`${g.name.trim() || "A variant group"} options add up to ${total}, but product stock is ${formData.stock}.`]
          : [];
      })
    : [];

  const handleChange = <K extends keyof ProductFormData>(field: K, value: ProductFormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setTouched((prev) => ({ ...prev, [field]: true }));
    // Editing a field clears its own error straight away. Submitting checks again.
    setErrors((prev) => {
      // The original-price check compares against the price, so it goes with it.
      const stale: (keyof ProductFormData)[] = field === "price" ? ["price", "originalPrice"] : [field];
      if (!stale.some((k) => prev[k])) return prev;
      const rest = { ...prev };
      stale.forEach((k) => delete rest[k]);
      return rest;
    });
  };

  const handleBlur = <K extends keyof ProductFormData>(field: K) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const uploadImages = async (files: File[]) => {
    const room = 10 - formData.images.filter((src) => !isPlaceholder(src)).length;
    const batch = files.slice(0, Math.max(0, room));
    if (files.length > batch.length) setImageErrors(["Maximum 10 images allowed"]);
    else setImageErrors([]);
    if (batch.length === 0) return;

    // 1. Generate instant local previews so the user immediately sees their images
    const localPreviews = batch.map((file) => URL.createObjectURL(file));
    setFormData((prev) => ({
      ...prev,
      images: [...prev.images.filter((src) => !isPlaceholder(src)), ...localPreviews],
    }));
    setTouched((prev) => ({ ...prev, images: true }));

    // 2. Upload to backend in background and swap blob URLs with permanent server URLs
    setUploadingCount((n) => n + batch.length);
    const failures: string[] = [];

    await Promise.all(
      batch.map(async (file, idx) => {
        const previewUrl = localPreviews[idx];
        const { data, error } = await uploadFileDirect(file, "product");
        if (error || !data?.url) {
          failures.push(`${file.name}: ${error?.message ?? "upload failed"}`);
          // Revert preview on failure
          setFormData((prev) => ({ ...prev, images: prev.images.filter((img) => img !== previewUrl) }));
          URL.revokeObjectURL(previewUrl);
        } else {
          const remoteUrl = data.url;
          setFormData((prev) => ({
            ...prev,
            images: prev.images.map((img) => (img === previewUrl ? remoteUrl : img)),
          }));
          URL.revokeObjectURL(previewUrl);
        }
        setUploadingCount((n) => n - 1);
      })
    );

    if (failures.length > 0) setImageErrors(failures);
  };

  // One group per product carries the option photos (usually Color); the others
  // hide the tile so two groups never fight over which photo the gallery shows.
  const photoGroupId = (formData.variantGroups ?? []).find((g) => g.options.some((o) => o.image))?.id;
  const [uploadingOptions, setUploadingOptions] = useState<string[]>([]);
  const [optionPhotoError, setOptionPhotoError] = useState<string | null>(null);

  const setOptionImage = (groupId: string, optionId: string, image: string | undefined) =>
    handleChange(
      "variantGroups",
      (formData.variantGroups ?? []).map((g) =>
        g.id === groupId
          ? { ...g, options: g.options.map((o) => (o.id === optionId ? { ...o, image } : o)) }
          : g
      )
    );

  const pickOptionPhoto = (groupId: string, optionId: string) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      setOptionPhotoError(null);
      setUploadingOptions((ids) => [...ids, optionId]);
      setUploadingCount((n) => n + 1);
      const { data, error } = await uploadFileDirect(file, "product");
      setUploadingCount((n) => n - 1);
      setUploadingOptions((ids) => ids.filter((id) => id !== optionId));
      if (error || !data?.url) {
        setOptionPhotoError(`${file.name}: ${error?.message ?? "upload failed"}`);
        return;
      }
      const url = data.url;
      // Re-read the groups after the upload, in case other edits happened meanwhile.
      setFormData((prev) => ({
        ...prev,
        variantGroups: (prev.variantGroups ?? []).map((g) =>
          g.id === groupId
            ? { ...g, options: g.options.map((o) => (o.id === optionId ? { ...o, image: url } : o)) }
            : g
        ),
      }));
    };
    input.click();
  };

  const removeImage = (index: number) => {
    const target = formData.images[index];
    if (target && target.startsWith("blob:")) {
      URL.revokeObjectURL(target);
    }
    setImageErrors([]);
    handleChange("images", formData.images.filter((_, i) => i !== index));
  };

  const reorderImages = (fromIndex: number, toIndex: number) => {
    const newImages = [...formData.images];
    const [removed] = newImages.splice(fromIndex, 1);
    newImages.splice(toIndex, 0, removed);
    handleChange("images", newImages);
  };

  const addVariantGroup = () => {
    handleChange("variantGroups", [
      ...(formData.variantGroups ?? []),
      {
        id: `vg-${Date.now()}`,
        name: "",
        required: true,
        options: [{ id: `vo-${Date.now()}-1`, value: "", available: true }],
      },
    ]);
    handleChange("hasVariants", true);
  };

  const removeVariantGroup = (groupId: string) => {
    handleChange("variantGroups", (formData.variantGroups ?? []).filter((g) => g.id !== groupId));
    handleChange("variants", (formData.variants ?? []).filter((v) => !v.attributes[groupId]));
  };

  const updateVariantGroup = (groupId: string, updates: Partial<ProductVariantGroup>) => {
    handleChange(
      "variantGroups",
      (formData.variantGroups ?? []).map((g) => (g.id === groupId ? { ...g, ...updates } : g))
    );
  };

  const addVariantOption = (groupId: string) => {
    handleChange(
      "variantGroups",
      (formData.variantGroups ?? []).map((g) =>
        g.id === groupId
          ? { ...g, options: [...(g.options ?? []), { id: `vo-${Date.now()}-${(g.options ?? []).length + 1}`, value: "", available: true }] }
          : g
      )
    );
  };

  const removeVariantOption = (groupId: string, optionId: string) => {
    handleChange(
      "variantGroups",
      (formData.variantGroups ?? []).map((g) =>
        g.id === groupId
          ? { ...g, options: (g.options ?? []).filter((o) => o.id !== optionId) }
          : g
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadingCount > 0) {
      setImageErrors(["Please wait for images to finish uploading before saving."]);
      return;
    }
    setTouched(
      Object.keys(formData).reduce((acc, k) => ({ ...acc, [k]: true }), {} as Record<string, boolean>)
    );
    const found = validate();
    if (Object.keys(found).length > 0) {
      const first = FIELD_ORDER.find((k) => found[k]);
      const el = first ? document.getElementById(first) : null;
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus({ preventScroll: true });
      return;
    }
    await onSave(formData);
  };

  const validationSummary = Object.entries(errors).filter(([key]) => touched[key as keyof ProductFormData]);

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-3xl">
      {validationSummary.length > 0 && (
        <div className="bg-kampmax-error/10 border border-kampmax-error/20 rounded-lg p-3 mb-4">
          <div className="flex items-center gap-2 text-sm text-kampmax-error mb-1">
            <AlertCircle className="h-4 w-4" />
            <span className="font-medium">Please fix the following errors:</span>
          </div>
          <ul className="list-disc list-inside text-sm text-kampmax-error space-y-0.5">
            {validationSummary.map(([key, msg]) => (
              <li key={key}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Basic Information */}
      <div className="border border-kampmax-border rounded-xl bg-white p-4 space-y-4">
        <div className="flex items-center gap-3">
          <Package className="h-5 w-5 text-kampmax-blue" />
          <h3 className="text-sm font-semibold text-kampmax-text">Basic Information</h3>
        </div>

        <div>
          <Label htmlFor="title">Product Name *</Label>
          <Input
            id="title"
            value={formData.title}
            onChange={(e) => handleChange("title", e.target.value)}
            onBlur={() => handleBlur("title")}
            placeholder="Enter product name"
            className={cn("mt-1", touched.title && errors.title && "border-kampmax-error")}
            aria-invalid={touched.title && !!errors.title}
            aria-describedby={touched.title && errors.title ? "title-error" : undefined}
          />
          {touched.title && errors.title && (
            <p id="title-error" className="mt-1 text-sm text-kampmax-error" role="alert">
              {errors.title}
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            value={formData.description}
            onChange={(e) => handleChange("description", e.target.value)}
            onBlur={() => handleBlur("description")}
            rows={3}
            placeholder="Describe your product..."
            className={cn("mt-1", touched.description && errors.description && "border-kampmax-error")}
            aria-invalid={touched.description && !!errors.description}
          />
          {touched.description && errors.description && (
            <p className="mt-1 text-sm text-kampmax-error" role="alert">{errors.description}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="categoryId">Category *</Label>
            <Select
              id="categoryId"
              value={formData.categoryId}
              onChange={(e) => handleChange("categoryId", e.target.value)}
              onBlur={() => handleBlur("categoryId")}
              placeholder="Select category"
              className={cn("mt-1", touched.categoryId && errors.categoryId && "border-kampmax-error")}
              aria-invalid={touched.categoryId && !!errors.categoryId}
            >
              <option value="">Select category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            {touched.categoryId && errors.categoryId && (
              <p className="mt-1 text-sm text-kampmax-error" role="alert">{errors.categoryId}</p>
            )}
          </div>

          <div>
            <Label htmlFor="campusId">Campus *</Label>
            <Select
              id="campusId"
              value={formData.campusId}
              onChange={(e) => handleChange("campusId", e.target.value)}
              onBlur={() => handleBlur("campusId")}
              placeholder="Select campus"
              className={cn("mt-1", touched.campusId && errors.campusId && "border-kampmax-error")}
              aria-invalid={touched.campusId && !!errors.campusId}
            >
              <option value="">Select campus</option>
              {campuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            {touched.campusId && errors.campusId && (
              <p className="mt-1 text-sm text-kampmax-error" role="alert">{errors.campusId}</p>
            )}
          </div>
        </div>

        <div>
          <Label htmlFor="condition">Condition</Label>
          <Select
            id="condition"
            value={formData.condition}
            onChange={(e) => handleChange("condition", e.target.value as ProductCondition)}
            className="mt-1"
          >
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Pricing & Stock */}
      <div className="border border-kampmax-border rounded-xl bg-white p-4 space-y-4">
        <div className="flex items-center gap-3">
          <DollarSign className="h-5 w-5 text-kampmax-blue" />
          <h3 className="text-sm font-semibold text-kampmax-text">Pricing & Stock</h3>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="price">Price (₦) *</Label>
            <Input
              id="price"
              type="number"
              min="0"
              step="1"
              value={formData.price.toString()}
              onChange={(e) => handleChange("price", Number(e.target.value) || 0)}
              onBlur={() => handleBlur("price")}
              className={cn("mt-1", touched.price && errors.price && "border-kampmax-error")}
              aria-invalid={touched.price && !!errors.price}
            />
            {touched.price && errors.price && (
              <p className="mt-1 text-sm text-kampmax-error" role="alert">{errors.price}</p>
            )}
          </div>

          <div>
            <Label htmlFor="originalPrice">Original Price (₦)</Label>
            <Input
              id="originalPrice"
              type="number"
              min="0"
              step="1"
              value={formData.originalPrice?.toString() ?? ""}
              onChange={(e) => handleChange("originalPrice", e.target.value ? Number(e.target.value) : undefined)}
              placeholder="e.g., 50000"
              className={cn("mt-1", touched.originalPrice && errors.originalPrice && "border-kampmax-error")}
              aria-invalid={touched.originalPrice && !!errors.originalPrice}
            />
            {touched.originalPrice && errors.originalPrice ? (
              <p className="mt-1 text-sm text-kampmax-error" role="alert">{errors.originalPrice}</p>
            ) : (
              <p className="mt-1 text-xs text-kampmax-text-secondary">Shows as strikethrough price</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="stock">Stock Quantity *</Label>
            <Input
              id="stock"
              type="number"
              min="0"
              step="1"
              value={formData.stock.toString()}
              onChange={(e) => handleChange("stock", Number(e.target.value) || 0)}
              onBlur={() => handleBlur("stock")}
              className={cn("mt-1", touched.stock && errors.stock && "border-kampmax-error")}
              aria-invalid={touched.stock && !!errors.stock}
            />
            {touched.stock && errors.stock && (
              <p className="mt-1 text-sm text-kampmax-error" role="alert">{errors.stock}</p>
            )}
          </div>

          <div>
            <Label htmlFor="lowStockThreshold">Low Stock Threshold</Label>
            <Input
              id="lowStockThreshold"
              type="number"
              min="1"
              step="1"
              value={formData.lowStockThreshold.toString()}
              onChange={(e) => handleChange("lowStockThreshold", Number(e.target.value) || 5)}
              className="mt-1"
            />
            <p className="mt-1 text-xs text-kampmax-text-secondary">Alert when stock reaches this level</p>
          </div>
        </div>

        <div>
          <Label htmlFor="costPrice">Cost Price (₦)</Label>
          <Input
            id="costPrice"
            type="number"
            min="0"
            step="1"
            value={formData.costPrice?.toString() ?? ""}
            onChange={(e) => handleChange("costPrice", e.target.value ? Number(e.target.value) : undefined)}
            placeholder="e.g., 30000"
            className="mt-1"
          />
          <p className="mt-1 text-xs text-kampmax-text-secondary">Internal use only — never shown to customers</p>
        </div>

        <div>
          <Label htmlFor="sku">SKU (Stock Keeping Unit)</Label>
          <Input
            id="sku"
            value={formData.sku}
            onChange={(e) => handleChange("sku", e.target.value.toUpperCase())}
            placeholder="e.g., ADG-IP13PM-256-GRY"
            className={cn("mt-1 font-mono text-sm", touched.sku && errors.sku && "border-kampmax-error")}
            aria-invalid={touched.sku && !!errors.sku}
          />
          {touched.sku && errors.sku && (
            <p className="mt-1 text-sm text-kampmax-error" role="alert">{errors.sku}</p>
          )}
          <p className="mt-1 text-xs text-kampmax-text-secondary">Unique within your store. Uppercase letters, numbers, hyphens only.</p>
        </div>
      </div>

      {/* Images */}
      <div
        id="images"
        tabIndex={-1}
        className={cn(
          "border rounded-xl bg-white p-4 space-y-4 outline-none",
          touched.images && errors.images ? "border-kampmax-error" : "border-kampmax-border"
        )}
      >
        <div className="flex items-center gap-3">
          <Image className="h-5 w-5 text-kampmax-blue" />
          <h3 className="text-sm font-semibold text-kampmax-text">Images</h3>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2">
          {formData.images.map((img, idx) => (
            <div key={idx} className="relative w-24 h-24 flex-shrink-0 rounded-lg overflow-hidden border border-kampmax-border bg-kampmax-muted/30">
              <img
                src={img}
                alt={`Product image ${idx + 1}`}
                className="w-full h-full object-cover"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (!target.src.includes("placeholder-product.svg")) {
                    target.src = "/placeholder-product.svg";
                    // Say so, instead of quietly showing the default picture.
                    setImageErrors(["An image couldn't be loaded, so the default picture is shown. Remove it and upload it again."]);
                  }
                }}
              />
              {img.startsWith("blob:") && (
                <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center gap-1 pointer-events-none">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span className="text-[10px] text-white font-medium">Uploading</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => removeImage(idx)}
                className="absolute top-1 right-1 p-1 rounded-full bg-black/60 text-white hover:bg-black/80 z-10 transition-colors"
                aria-label={`Remove image ${idx + 1}`}
              >
                <Trash2 className="h-3 w-3" />
              </button>
              <DragHandle />
            </div>
          ))}
          <button
            type="button"
            onClick={() => {
              const input = document.createElement("input");
              input.type = "file";
              input.accept = "image/*";
              input.multiple = true;
              input.onchange = (e) => {
                const files = Array.from((e.target as HTMLInputElement).files ?? []);
                void uploadImages(files);
              };
              input.click();
            }}
            disabled={formData.images.length >= 10 || uploadingCount > 0}
            className="w-24 h-24 flex-shrink-0 rounded-lg border-2 border-dashed border-kampmax-border flex items-center justify-center flex-col gap-1 text-kampmax-text-secondary hover:border-kampmax-blue hover:text-kampmax-blue transition-colors"
          >
            <Upload className="h-6 w-6" />
            <span className="text-xs">{uploadingCount > 0 ? "Uploading..." : "Add"}</span>
          </button>
        </div>

        {imageErrors.length > 0 ? (
          <p className="text-sm text-kampmax-error" role="alert">{imageErrors[0]}</p>
        ) : (
          touched.images && errors.images && (
            <p className="text-sm text-kampmax-error" role="alert">{errors.images}</p>
          )
        )}
        <p className="text-xs text-kampmax-text-secondary">
          Drag to reorder. First image is the thumbnail. Max 10 images.
        </p>
      </div>

      {/* Variants */}
      <SectionHeader title="Variants" icon={Settings}>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="flex items-center gap-2 mb-0">
              <input
                type="checkbox"
                checked={formData.hasVariants}
                onChange={(e) => handleChange("hasVariants", e.target.checked)}
                className="h-4 w-4 rounded border-kampmax-border text-kampmax-blue"
              />
              <span className="text-sm font-medium text-kampmax-text">This product has variants (e.g., size, color)</span>
            </Label>
          </div>

          {formData.hasVariants && (
            <div className="space-y-4">
              {(formData.variantGroups ?? []).map((group, gIdx) => (
                <div key={group.id} className="border border-kampmax-border rounded-lg p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <DragHandle />
                      <Input
                        placeholder="Variant name (e.g., Color, Size)"
                        value={group.name}
                        onChange={(e) => updateVariantGroup(group.id, { name: e.target.value })}
                        className="w-40 text-sm"
                      />
                      <Label className="flex items-center gap-1.5 text-sm">
                        <input
                          type="checkbox"
                          checked={group.required}
                          onChange={(e) => updateVariantGroup(group.id, { required: e.target.checked })}
                          className="h-4 w-4 rounded border-kampmax-border text-kampmax-blue"
                        />
                        Required
                      </Label>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeVariantGroup(group.id)}
                      className="p-1 text-kampmax-text-secondary hover:text-kampmax-error"
                      aria-label={`Remove ${group.name || "variant group"}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    {group.options.map((option, oIdx) => (
                      <div key={option.id} className="flex items-center gap-2">
                        <DragHandle />
                        {(!photoGroupId || photoGroupId === group.id) && (
                          <div className="relative h-9 w-9 shrink-0">
                            <button
                              type="button"
                              onClick={() => pickOptionPhoto(group.id, option.id)}
                              disabled={uploadingOptions.includes(option.id)}
                              aria-label={option.image ? `Change photo for ${option.value || "option"}` : `Add photo for ${option.value || "option"}`}
                              title="Photo shown when a shopper picks this option"
                              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-md border border-dashed border-kampmax-border text-kampmax-text-secondary hover:border-kampmax-blue hover:text-kampmax-blue"
                            >
                              {uploadingOptions.includes(option.id) ? (
                                <div className="h-4 w-4 animate-spin rounded-full border-2 border-kampmax-blue border-t-transparent" />
                              ) : option.image ? (
                                <img src={option.image} alt="" className="h-full w-full object-cover" />
                              ) : (
                                <Upload className="h-4 w-4" />
                              )}
                            </button>
                            {option.image && (
                              <button
                                type="button"
                                onClick={() => setOptionImage(group.id, option.id, undefined)}
                                aria-label={`Remove photo for ${option.value || "option"}`}
                                className="absolute -right-1 -top-1 rounded-full bg-black/70 p-0.5 text-white hover:bg-black"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        )}
                        <Input
                          placeholder={`Option ${oIdx + 1} (e.g., Red, Large)`}
                          value={option.value}
                          onChange={(e) =>
                            updateVariantGroup(group.id, {
                              options: group.options.map((o, i) =>
                                i === oIdx ? { ...o, value: e.target.value } : o
                              ),
                            })
                          }
                          className="flex-1 text-sm"
                        />
                        <Input
                          type="number"
                          placeholder="Extra ₦ on base price"
                          title="Amount added to the product price when this option is chosen (0 or empty = same price)"
                          value={option.priceModifier?.toString() ?? ""}
                          onChange={(e) =>
                            updateVariantGroup(group.id, {
                              options: group.options.map((o, i) =>
                                i === oIdx ? { ...o, priceModifier: e.target.value ? Number(e.target.value) : undefined } : o
                              ),
                            })
                          }
                          className="w-36 text-sm"
                        />
                        <Input
                          type="number"
                          placeholder="Stock"
                          min="0"
                          value={option.stock?.toString() ?? ""}
                          onChange={(e) =>
                            updateVariantGroup(group.id, {
                              options: group.options.map((o, i) =>
                                i === oIdx ? { ...o, stock: e.target.value ? Number(e.target.value) : undefined } : o
                              ),
                            })
                          }
                          className="w-20 text-sm"
                        />
                        <label className="flex items-center gap-1.5 text-sm">
                          <input
                            type="checkbox"
                            checked={option.available ?? true}
                            onChange={(e) =>
                              updateVariantGroup(group.id, {
                                options: group.options.map((o, i) =>
                                  i === oIdx ? { ...o, available: e.target.checked } : o
                                ),
                              })
                            }
                            className="h-4 w-4 rounded border-kampmax-border text-kampmax-blue"
                          />
                          Active
                        </label>
                        <button
                          type="button"
                          onClick={() => removeVariantOption(group.id, option.id)}
                          className="p-1 text-kampmax-text-secondary hover:text-kampmax-error"
                          aria-label="Remove option"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => addVariantOption(group.id)}
                      className="text-sm text-kampmax-blue hover:underline flex items-center gap-1"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Option
                    </button>
                  </div>
                </div>
              ))}
              {(formData.variantGroups ?? []).length === 0 && (
                <p className="text-sm text-kampmax-text-secondary text-center py-4">
                  No variant groups yet. Add your first group below.
                </p>
              )}
              {optionPhotoError && (
                <p className="text-sm text-kampmax-error" role="alert">{optionPhotoError}</p>
              )}
              {photoGroupId && (formData.variantGroups ?? []).length > 1 && (
                <p className="text-xs text-kampmax-text-secondary">
                  Option photos are on {(formData.variantGroups ?? []).find((g) => g.id === photoGroupId)?.name.trim() || "the first group"} only.
                  Remove its photos to put them on another group.
                </p>
              )}
              {stockMismatchWarnings.length > 0 && (
                <div className="rounded-lg border border-kampmax-border bg-kampmax-muted/50 p-3 text-sm text-kampmax-text-secondary" role="status">
                  {stockMismatchWarnings.map((w) => (
                    <p key={w}>{w}</p>
                  ))}
                  <p className="mt-1">You can still save. Check the numbers if they should match.</p>
                </div>
              )}
              <button
                type="button"
                onClick={addVariantGroup}
                className="w-full py-2 border-2 border-dashed border-kampmax-border rounded-lg text-sm text-kampmax-text-secondary hover:border-kampmax-blue hover:text-kampmax-blue transition-colors"
              >
                <Plus className="h-4 w-4 inline mr-1.5" />
                Add Variant Group
              </button>
            </div>
          )}
        </div>
      </SectionHeader>

      {/* Delivery & Location */}
      <div className="border border-kampmax-border rounded-xl bg-white p-4 space-y-4">
        <div className="flex items-center gap-3">
          <Globe className="h-5 w-5 text-kampmax-blue" />
          <h3 className="text-sm font-semibold text-kampmax-text">Delivery & Location</h3>
        </div>

        <div className="flex gap-4">
          <Label className="flex items-center gap-2 cursor-pointer">
            <Checkbox checked={formData.allowPickup} onChange={(e) => handleChange("allowPickup", e.target.checked)} />
            <span className="text-sm text-kampmax-text">Allow Pickup</span>
          </Label>
          <Label className="flex items-center gap-2 cursor-pointer">
            <Checkbox checked={formData.allowDelivery} onChange={(e) => handleChange("allowDelivery", e.target.checked)} />
            <span className="text-sm text-kampmax-text">Allow Delivery</span>
          </Label>
        </div>

        <label className="block text-sm font-medium">Pay on Delivery
          <select className="mt-1 w-full rounded-lg border p-3" value={formData.handover} onChange={e => handleChange("handover", e.target.value)}>
            {Object.entries(rules).map(([id,label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <p className="text-xs text-kampmax-text-secondary">{store.data?.handoverBlocked ? "Disabled by Kampmax." : "Enable Pay on Delivery in Store settings. Only enabled delivery methods apply."}</p>
        {formData.allowPickup && (stations.length > 0 || formData.stationIds.length > 0) && (
          <fieldset className="space-y-2 text-sm">
            <legend>Pickup stations</legend>
            <label className="flex gap-2"><input type="checkbox" checked={!formData.stationIds.length} onChange={() => handleChange("stationIds", [])} />All approved, active stations</label>
            {stations.map(s => <label key={s.id} className="flex gap-2"><input type="checkbox" checked={formData.stationIds.includes(s.id)} onChange={() => handleChange("stationIds", toggleStation(formData.stationIds, s.id))} />{s.name} {!s.active && "(inactive)"}</label>)}
            {formData.stationIds.some(id => !stations.some(s => s.id === id)) && <button type="button" onClick={() => handleChange("stationIds", formData.stationIds.filter(id => stations.some(s => s.id === id)))}>Clear removed stations</button>}
          </fieldset>
        )}
        {formData.allowDelivery && (
          <div>
            <Label htmlFor="deliveryFee">Delivery Fee (₦)</Label>
            <Input
              id="deliveryFee"
              type="number"
              min="0"
              step="1"
              value={formData.deliveryFee?.toString() ?? ""}
              onChange={(e) => handleChange("deliveryFee", e.target.value ? Number(e.target.value) : undefined)}
              placeholder="0 = Free delivery"
              className="mt-1"
            />
          </div>
        )}

        {formData.allowPickup && !stations.length && <p className="text-sm">No approved pickup stations yet. Submit one under Store settings.</p>}

        <div>
          <Label htmlFor="tags">Tags (comma-separated)</Label>
          <Input
            id="tags"
            value={formData.tags.join(", ")}
            onChange={(e) => handleChange("tags", e.target.value.split(",").map((t) => t.trim()).filter(Boolean))}
            placeholder="electronics, smartphone, apple, sale"
            className="mt-1"
          />
          <p className="mt-1 text-xs text-kampmax-text-secondary">Helps customers find your product</p>
        </div>
      </div>

      {/* Publishing */}
      <SectionHeader title="Publishing" icon={Globe}>
        <div className="space-y-4">
          <div>
            <Label>Status</Label>
            <div className="flex gap-2 mt-2">
              {PUBLISH_STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleChange("publishedStatus", opt.value)}
                  className={cn(
                    "flex-1 py-2.5 rounded-lg text-sm font-medium border transition-colors capitalize",
                    formData.publishedStatus === opt.value
                      ? "bg-kampmax-navy text-white border-kampmax-navy"
                      : "bg-white text-kampmax-text border-kampmax-border"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {formData.publishedStatus === "active" && (
            <div className="bg-kampmax-success/10 border border-kampmax-success/20 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <CheckCircle className="h-5 w-5 text-kampmax-success flex-shrink-0 mt-0.5" />
                <div className="text-sm text-kampmax-success">
                  <p className="font-medium">Ready to publish</p>
                  <p>This product will be visible on your storefront immediately after saving.</p>
                </div>
              </div>
            </div>
          )}

          {formData.publishedStatus === "draft" && (
            <div className="bg-kampmax-muted/50 border border-kampmax-border rounded-lg p-3">
              <div className="flex items-start gap-2">
                <EyeOff className="h-5 w-5 text-kampmax-text-secondary flex-shrink-0 mt-0.5" />
                <div className="text-sm text-kampmax-text-secondary">
                  <p className="font-medium">Saved as draft</p>
                  <p>This product is not visible on your storefront. Publish when ready.</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </SectionHeader>

      {/* Actions */}
      <div className="flex gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isLoading} className="flex-1">
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading || uploadingCount > 0} className="flex-1">
          {isLoading ? "Saving..." : isEditing ? "Save Changes" : "Create Product"}
        </Button>
      </div>
    </form>
  );
}