"use client";

import { useState } from "react";
import Link from "next/link";
import { Bike, Clock3, ShoppingBag, Truck } from "lucide-react";

import { PaginationControls } from "@/components/shared/pagination-controls";
import { ProductCardSkeleton } from "@/components/shared/product-card-skeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ROUTES } from "@/constants/routes";
import { FoodTypeMark } from "@/features/products/components/product-badges";
import { ProductCard } from "@/features/products/components/product-card";
import { useStoreProducts } from "@/features/products/hooks";
import { StoreHeader } from "@/features/stores/components/store-header";
import { StoreHoursPanel } from "@/features/stores/components/store-hours-panel";
import { StoreReviews } from "@/features/stores/components/store-reviews";
import { useStore } from "@/features/stores/hooks";
import type { PaginatedResponse } from "@/types/api";
import type { Product } from "@/types/product";
import type { Store, StoreDeliverySettings } from "@/types/store";

const PRODUCTS_PAGE_SIZE = 12;

const DELIVERY_SPEED_LABELS: Record<string, string> = {
  "10_min": "10 minutes",
  same_day: "Same day",
  next_day: "Next day",
  "3_5_days": "3–5 days",
  custom: "Custom window",
};

function DeliveryInfoPanel({
  settings,
  isService,
}: {
  settings: StoreDeliverySettings;
  isService: boolean;
}) {
  const showDeliveryDetails = settings.mode !== "pickup_only";
  const rows = [
    {
      icon: settings.mode === "pickup_only" ? ShoppingBag : Truck,
      label: isService ? "Service mode" : "Delivery mode",
      value: isService
        ? settings.mode === "both"
          ? "In-shop & home visits"
          : settings.mode === "pickup_only"
            ? "At business location"
            : "Home / on-site visits"
        : settings.mode === "both"
          ? "Delivery & pickup"
          : settings.mode === "pickup_only"
            ? "Pickup only"
            : "Delivery only",
    },
    showDeliveryDetails &&
      settings.deliveryRadiusKm != null && {
        icon: Bike,
        label: isService ? "Service area" : "Delivery radius",
        value: `${settings.deliveryRadiusKm} km`,
      },
    showDeliveryDetails &&
      settings.deliveryFee != null && {
        icon: Truck,
        label: isService ? "Visit fee" : "Delivery fee",
        value: settings.deliveryFee > 0 ? `₹${settings.deliveryFee}` : "Free",
      },
    showDeliveryDetails &&
      settings.freeDeliveryThreshold != null && {
        icon: Truck,
        label: isService ? "Free visit over" : "Free delivery over",
        value: `₹${settings.freeDeliveryThreshold}`,
      },
    showDeliveryDetails &&
      settings.deliverySpeed && {
        icon: Clock3,
        label: isService ? "Availability" : "Delivery speed",
        value:
          settings.deliverySpeed === "custom" && settings.customWindowNote
            ? settings.customWindowNote
            : (DELIVERY_SPEED_LABELS[settings.deliverySpeed] ?? settings.deliverySpeed.replace(/_/g, " ")),
      },
  ].filter(Boolean) as { icon: typeof Truck; label: string; value: string }[];

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <div className="mb-1 text-sm font-semibold text-foreground">
        {isService ? "Service availability" : "Delivery"}
      </div>
      <dl className="flex flex-col gap-2">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-3 text-sm">
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <row.icon className="size-4" />
              {row.label}
            </dt>
            <dd className="text-right font-medium text-foreground">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function StoreDetailSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <Skeleton className="h-32 w-full rounded-lg sm:h-48" />
      <div className="flex items-end gap-4">
        <Skeleton className="-mt-10 size-20 rounded-xl sm:-mt-12 sm:size-24" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
    </div>
  );
}

export function StoreDetailClient({
  slug,
  initialStore,
  initialProducts,
}: {
  slug: string;
  initialStore?: Store;
  initialProducts?: PaginatedResponse<Product>;
}) {
  const [productsPage, setProductsPage] = useState(1);
  const [vegOnly, setVegOnly] = useState(false);

  const storeQuery = useStore(slug, initialStore);
  const useSsrProducts = productsPage === 1 && !vegOnly;
  const productsQuery = useStoreProducts(
    storeQuery.data?.id,
    {
      page: productsPage,
      limit: PRODUCTS_PAGE_SIZE,
      foodType: vegOnly ? "veg" : undefined,
    },
    useSsrProducts ? initialProducts : undefined
  );

  if (storeQuery.isLoading && !storeQuery.data) {
    return <StoreDetailSkeleton />;
  }

  if ((storeQuery.isError && !storeQuery.data) || !storeQuery.data) {
    return (
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-3 px-4 py-16 text-center">
        <h1 className="text-xl font-semibold text-foreground">Store not found</h1>
        <p className="text-sm text-muted-foreground">
          This store may have been removed or the link is incorrect.
        </p>
        <Button asChild size="sm" className="store-mode:hidden!">
          <Link href={ROUTES.stores}>Browse all stores</Link>
        </Button>
      </div>
    );
  }

  const store = storeQuery.data;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
      <StoreHeader store={store} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="flex flex-col gap-4">
          {store.deliverySettings && (
            <DeliveryInfoPanel
              settings={store.deliverySettings}
              isService={store.storeType === "service"}
            />
          )}
          {store.workingHours && store.workingHours.length > 0 && (
            <StoreHoursPanel workingHours={store.workingHours} />
          )}
        </aside>

        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-foreground">
              {store.storeType === "restaurant"
                ? "Menu"
                : store.storeType === "service"
                  ? "Services"
                  : "Products"}
            </h2>
            {store.storeType === "restaurant" && (
              <div className="flex items-center gap-2">
                <Switch
                  id="veg-only"
                  checked={vegOnly}
                  onCheckedChange={(checked) => {
                    setVegOnly(checked);
                    setProductsPage(1);
                  }}
                />
                <Label htmlFor="veg-only" className="flex items-center gap-1.5 font-normal">
                  <FoodTypeMark foodType="veg" />
                  Veg only
                </Label>
              </div>
            )}
          </div>
          {productsQuery.isLoading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : productsQuery.isError ? (
            <p className="text-sm text-destructive">Couldn&apos;t load products.</p>
          ) : productsQuery.data && productsQuery.data.data.length > 0 ? (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {productsQuery.data.data.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
              <PaginationControls
                page={productsPage}
                totalPages={productsQuery.data.meta.totalPages}
                onPageChange={setProductsPage}
              />
            </>
          ) : (
            <Card className="items-center py-10 text-center text-sm text-muted-foreground">
              {vegOnly
                ? "No veg items on the menu right now."
                : store.storeType === "service"
                  ? "This business hasn't listed any services yet."
                  : "This store hasn't listed any products yet."}
            </Card>
          )}
        </div>
      </div>

      <StoreReviews storeId={store.id} avgRating={store.avgRating} reviewCount={store.reviewCount} />
    </div>
  );
}
