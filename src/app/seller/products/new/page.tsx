"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { UtensilsCrossed } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { AiCatalogCopilot } from "@/features/seller/components/ai-catalog-copilot";
import { ProductForm } from "@/features/seller/components/product-form";
import { useMyStore, useSelectedStoreId } from "@/features/seller/hooks";

function NewSellerProductContent() {
  const router = useRouter();
  // `?scan=1` (the "Scan barcode" button on the products page) opens the camera straight away.
  const autoScan = useSearchParams().get("scan") === "1";
  const selectedStoreId = useSelectedStoreId();
  const storeQuery = useMyStore(Boolean(selectedStoreId), selectedStoreId);
  const store = storeQuery.data;

  if (!store) {
    return <Skeleton className="h-96 w-full" />;
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Add product</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            New products start out active and visible to shoppers immediately.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <AiCatalogCopilot key={store.id} store={store} triggerVariant="secondary" />
          <Button asChild variant="outline">
            <Link href={ROUTES.sellerScanMenu}>
              <UtensilsCrossed className="size-4" />
              Scan menu
            </Link>
          </Button>
        </div>
      </div>
      <ProductForm
        storeId={store.id}
        storeType={store.storeType}
        storeDeliveryMode={store.deliverySettings?.mode}
        autoScan={autoScan}
        onSuccess={() => router.push(ROUTES.sellerProducts)}
      />
    </div>
  );
}

export default function NewSellerProductPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <NewSellerProductContent />
    </Suspense>
  );
}
