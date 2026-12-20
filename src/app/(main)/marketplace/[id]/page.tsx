"use client";

import { use, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchDeliveryOffers } from "@/services/orders";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageContainer, Breadcrumbs } from "@/components/layout";
import { Button } from "@/components/ui";
import { useCart } from "@/lib/cart-context";
import { useAuth } from "@/lib/auth-context";
import { getProductById, fetchProductById, fetchProducts } from "@/services/products";
import { getVendorById } from "@/services/users";
import { useEnsureVendors } from "@/hooks/use-vendor-cache";
import { useApp } from "@/lib/app-context";
import { useWishlist } from "@/services/wishlist";
import { addRecentlyViewed } from "@/services/recently-viewed";
import { fetchReviewEligibility } from "@/services/reviews";
import { ProductQuestions } from "@/components/questions/ProductQuestions";
import { PausedStoreNotice } from "@/components/storefront/PausedStoreNotice";
import { usePausedStores } from "@/hooks/use-paused-stores";
import { pausedStoreText } from "@/lib/paused-stores";
import { ProductReviewsSection } from "@/components/reviews";
import { formatNaira, calculateDiscountPercentage } from "@/lib/utils";
import { EMPTY_CAMPUS } from "@/services/campus";
import { Product } from "@/types";
import {
  ProductGallery,
  VariantSelector,
  QuantitySelector,
  PurchaseActions,
  VendorCard,
  CampusDelivery,
  ProductSpecs,
  ProductDescription,
  TrustSignals,
  RelatedProducts,
  MobileStickyBar,
  AddedToCartToast,
  ProductInfoHeader,
  DesktopActions,
  RecentlyViewedBar,
  getVariantGroups,
  getOptionImages,
  getSpecs,
  getStockForSelection,
  calculateVariantPriceModifier,
  areAllVariantsSelected,
  VariantGroup,
} from "@/components/marketplace";

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { addItem } = useCart();
  const { user } = useAuth();
  const { campuses } = useApp();

  const [quantity, setQuantity] = useState(1);
  const wishlist = useWishlist();
  const liked = wishlist.has(id);
  const [choices, setSelectedVariants] = useState<Record<string, string>>({});
  const [added, setAdded] = useState(false);
  const [buyLoading, setBuyLoading] = useState(false);

  const [product, setProduct] = useState<Product | null>(() => getProductById(id) || null);
  const [isLoading, setIsLoading] = useState(!product);
  // A failed load is not the same as a missing product.
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let mounted = true;
    fetchProductById(id).then((res) => {
      if (!mounted) return;
      setLoadFailed(false);
      if (res.data) {
        setProduct(res.data);
        addRecentlyViewed(res.data);
      } else if (res.error && res.error.status !== 404) {
        setLoadFailed(true);
      }
      setIsLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [id, reloadKey]);

  // Seller and related items come from the live API, not whatever happens to be cached.
  useEnsureVendors(product ? [product.vendorId] : []);
  const paused = usePausedStores(product ? [product.vendorId] : []).size > 0;
  const offer = useQuery({
    queryKey: ["delivery-offers", product?.vendorId, product?.id],
    enabled: !!product?.vendorId,
    queryFn: async () => (await fetchDeliveryOffers([product!.vendorId], [product!.id]))[product!.vendorId] ?? null,
  }).data;
  const relatedQuery = useQuery({
    queryKey: ["marketplace", "related", product?.categoryId, product?.id],
    enabled: !!product?.categoryId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const res = await fetchProducts({
        categoryId: product!.categoryId,
        status: "ACTIVE",
        limit: 5,
      });
      if (res.error) throw res.error;
      return res.data.filter((p) => p.id !== product!.id).slice(0, 4);
    },
  });
  const similar = relatedQuery.data ?? [];

  // Only a buyer who received this product can review it; the server decides.
  const eligibilityQuery = useQuery({
    queryKey: ["reviews", "eligibility", "PRODUCT", id, user?.id],
    enabled: !!user?.id,
    staleTime: 60_000,
    queryFn: () => fetchReviewEligibility("PRODUCT", id),
  });

  useEffect(() => {
    if (product) {
      addRecentlyViewed(product);
    }
  }, [product]);

  const variantGroups = useMemo(() => (product ? getVariantGroups(product) : []), [product]);

  // The product's own photos first, then any option photos (e.g. each colour).
  const gallery = useMemo(() => {
    if (!product) return [];
    const images = [...new Set([...product.images, ...getOptionImages(variantGroups)])];
    return images.length > 0 ? images : ["/placeholder-product.svg"];
  }, [product, variantGroups]);

  // Set when the shopper picks an option that has a photo; the gallery follows it.
  const [focusImage, setFocusImage] = useState<string>();
  const chooseOption = (groupId: string, optionId: string) => {
    setSelectedVariants((s) => ({ ...s, [groupId]: optionId }));
    const image = variantGroups.find((g) => g.id === groupId)?.options.find((o) => o.id === optionId)?.image;
    if (image) setFocusImage(image);
  };

  const selectedVariants = useMemo(() => {
    const init: Record<string, string> = {};
    variantGroups.forEach((g) => {
      const first = g.options.find(o => o.available && o.id === choices[g.id]) ?? g.options.find(o => o.available);
      if (first) init[g.id] = first.id;
    });
    return init;
  }, [variantGroups, choices]);

  const variantPriceModifier = useMemo(
    () => calculateVariantPriceModifier(variantGroups, selectedVariants),
    [variantGroups, selectedVariants]
  );

  if (isLoading && !product) {
    return (
      <PageContainer className="py-8">
        <div className="animate-pulse space-y-6">
          <div className="h-4 w-48 bg-neutral-200 rounded" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="aspect-square bg-neutral-200 rounded-xl" />
            <div className="space-y-4">
              <div className="h-8 bg-neutral-200 rounded w-3/4" />
              <div className="h-6 bg-neutral-200 rounded w-1/3" />
              <div className="h-24 bg-neutral-200 rounded" />
              <div className="h-12 bg-neutral-200 rounded" />
            </div>
          </div>
        </div>
      </PageContainer>
    );
  }

  if (!product && loadFailed) {
    return (
      <PageContainer className="text-center py-16">
        <div className="max-w-md mx-auto" role="alert">
          <h1 className="text-lg font-bold text-neutral-900">We couldn&apos;t load this product</h1>
          <p className="text-sm text-neutral-500 mt-1">Check your connection and try again.</p>
          <div className="flex gap-2 justify-center mt-6">
            <Button variant="outline" onClick={() => router.back()}>Go back</Button>
            <Button
              variant="primary"
              onClick={() => {
                setIsLoading(true);
                setReloadKey((k) => k + 1);
              }}
            >
              Try again
            </Button>
          </div>
        </div>
      </PageContainer>
    );
  }

  if (!product) {
    return (
      <PageContainer className="text-center py-16">
        <div className="max-w-md mx-auto">
          <div className="w-16 h-16 mx-auto rounded-full bg-neutral-100 flex items-center justify-center mb-4">
            <svg className="h-8 w-8 text-neutral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
          </div>
          <h1 className="text-lg font-bold text-neutral-900">This product isn&apos;t available</h1>
          <p className="text-sm text-neutral-500 mt-1">It may have been removed or sold.</p>
          <div className="flex gap-2 justify-center mt-6">
            <Button variant="outline" onClick={() => router.back()}>Go back</Button>
            <Link href="/marketplace"><Button variant="primary">Back to the marketplace</Button></Link>
          </div>
        </div>
      </PageContainer>
    );
  }

  const vendor = getVendorById(product.vendorId);
  const campus = campuses.find((c) => c.id === product.campusId) ?? EMPTY_CAMPUS;
  const specs = getSpecs(product, campus.name || undefined);

  const isSold = product.status === "sold";
  const isRemoved = product.status === "removed";
  const isUnavailable = isSold || isRemoved;

  const effectivePrice = product.price + variantPriceModifier;
  // A variant's extra price lifts the struck-through price by the same amount, so
  // picking XL (+₦700) doesn't quietly shrink the discount.
  const effectiveOriginalPrice = product.originalPrice
    ? product.originalPrice + variantPriceModifier
    : undefined;
  const hasDiscount = !!effectiveOriginalPrice && effectiveOriginalPrice > effectivePrice;
  const discountPct = hasDiscount ? calculateDiscountPercentage(effectiveOriginalPrice!, effectivePrice) : 0;

  const allVariantsSelected = areAllVariantsSelected(variantGroups, selectedVariants);
  // Real stock from the backend for the chosen options (-1 = unlimited).
  const variantStock = getStockForSelection(product, selectedVariants);
  const inStock = !isUnavailable && variantStock > 0;
  const lowStock = inStock && variantStock <= 3;
  const maxQty = Math.min(10, variantStock || 10);

  const canAddToCart = !isUnavailable && !paused && inStock && allVariantsSelected && quantity >= 1 && quantity <= maxQty;

  const missingGroups = variantGroups.filter((g) => !selectedVariants[g.id]).map((g) => g.name);

  function buildVariantLabel(): string | undefined {
    if (!variantGroups.length || !Object.keys(selectedVariants).length) return undefined;
    const parts: string[] = [];
    variantGroups.forEach((g) => {
      const selId = selectedVariants[g.id];
      const opt = g.options.find((o) => o.id === selId);
      if (opt) parts.push(`${g.name}: ${opt.value}`);
    });
    return parts.length ? parts.join(" · ") : undefined;
  }

  /** Every chosen option; the server prices the line and checks stock from these. */
  function serverVariations(): Array<{ name: string; option: string }> | undefined {
    const picks = variantGroups.flatMap((group) => {
      const option = group.options.find((o) => o.id === selectedVariants[group.id]);
      return option ? [{ name: group.name, option: option.value || option.label || option.id }] : [];
    });
    return picks.length ? picks : undefined;
  }

  function handleAddToCart() {
    if (!product || !canAddToCart) return;
    const cartProduct = { ...product, price: effectivePrice };
    addItem(cartProduct, quantity, {
      variantLabel: buildVariantLabel(),
      selectedVariants,
      serverVariations: serverVariations(),
      unitPrice: effectivePrice,
      openDrawer: true,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  }

  function handleBuyNow() {
    if (!product || !canAddToCart) return;
    setBuyLoading(true);
    const cartProduct = { ...product, price: effectivePrice };
    addItem(cartProduct, quantity, {
      variantLabel: buildVariantLabel(),
      selectedVariants,
      serverVariations: serverVariations(),
      unitPrice: effectivePrice,
      openDrawer: false,
    });
    setTimeout(() => {
      setBuyLoading(false);
      router.push("/checkout");
    }, 450);
  }

  return (
    <div className="pb-24 lg:pb-0">
      <div className="hidden lg:block border-b border-neutral-200 bg-white">
        <PageContainer className="py-3">
          <Breadcrumbs items={[{ label: "Marketplace", href: "/marketplace" }, { label: product.title }]} />
        </PageContainer>
      </div>

      <PageContainer className="py-0 lg:py-6">
        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-6 lg:gap-8 items-start">
          <div className="-mx-4 lg:mx-0">
            <ProductGallery
              images={gallery}
              focusImage={focusImage}
              title={product.title}
              hasDiscount={hasDiscount}
              discountPct={discountPct}
              onBack={() => router.back()}
              showBack
            />
          </div>

          <div className="space-y-5">
            <DesktopActions
              liked={liked}
              onLikeToggle={async () => {
                if (!product) return;
                const res = await wishlist.toggle(product.id);
                if (res.needsLogin) router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
              }}
              onShare={() => navigator.share?.({ title: product.title, url: window.location.href }).catch(() => {})}
            />

            {(offer?.handoverDoor || offer?.handoverPickup) && (
              <p className="text-sm font-medium text-emerald-700">Pay on Delivery available {offer.handoverDoor && offer.handoverPickup ? "for pickup and delivery" : offer.handoverPickup ? "for pickup" : "at your door"}</p>
            )}
            {!!offer?.pickupAvailable && !!offer.stations?.length && <p className="text-sm">Pickup at {offer.stations.map(s => s.name).join(", ")}</p>}
            <ProductInfoHeader
              product={{ ...product, originalPrice: effectiveOriginalPrice }}
              effectivePrice={effectivePrice}
              inStock={inStock}
              lowStock={lowStock}
              variantStock={variantStock}
              isSold={isSold}
              isRemoved={isRemoved}
              hasDiscount={hasDiscount}
              discountPct={discountPct}
            />

            <VariantSelector
              variantGroups={variantGroups}
              selectedVariants={selectedVariants}
              onChange={chooseOption}
              allSelected={allVariantsSelected}
              missingGroups={missingGroups}
            />

            <QuantitySelector quantity={quantity} maxQty={maxQty} onChange={setQuantity} />

            {paused && (
              <PausedStoreNotice
                text={pausedStoreText(vendor?.storeName ?? "This seller")}
                hint="You can message the seller or save this for later."
              />
            )}

            <PurchaseActions
              canAddToCart={canAddToCart}
              isUnavailable={isUnavailable}
              allVariantsSelected={allVariantsSelected}
              inStock={inStock}
              added={added}
              buyLoading={buyLoading}
              onAddToCart={handleAddToCart}
              onBuyNow={handleBuyNow}
            />

            <VendorCard
              vendor={vendor}
              campusName={campus.name}
              productLocation={offer?.stations?.[0]?.address}
              productId={product.id}
              productTitle={product.title}
              productPrice={effectivePrice}
              productImage={gallery[0]}
            />

            <CampusDelivery
              campus={campus}
              productLocation={product.location}
              allowPickup={!!offer?.pickupAvailable}
              allowDelivery={offer?.deliveryAvailable ?? product.allowDelivery}
              deliveryFee={offer?.deliveryFee ?? product.deliveryFee}
            />
          </div>
        </div>

        <div className="mt-8 space-y-6">
          <ProductDescription description={product.description} />
          <ProductSpecs specs={specs} sku={product.sku} createdAt={product.createdAt} tags={product.tags} />
          <TrustSignals vendorVerified={vendor?.verified} />
          <ProductReviewsSection
            productId={product.id}
            vendorId={product.vendorId}
            userId={user?.id ?? null}
            isVerifiedBuyer={eligibilityQuery.data?.eligible ?? false}
            productTitle={product.title}
          />
          <ProductQuestions productId={product.id} />

          <RelatedProducts products={similar} currentCategoryId={product.categoryId} />

          <RecentlyViewedBar excludeId={product.id} />
        </div>
      </PageContainer>

      <MobileStickyBar
        price={effectivePrice}
        quantity={quantity}
        hasDiscount={hasDiscount}
        discountPct={discountPct}
        canAddToCart={canAddToCart}
        buyLoading={buyLoading}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
      />

      <AddedToCartToast visible={added} quantity={quantity} />
    </div>
  );
}