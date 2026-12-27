"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { MenuScannerWizard } from "@/features/seller/components/menu-scanner-wizard";
import { useMyStore, useSelectedStoreId } from "@/features/seller/hooks";

export default function ScanMenuPage() {
  const router = useRouter();
  const selectedStoreId = useSelectedStoreId();
  const storeQuery = useMyStore(Boolean(selectedStoreId), selectedStoreId);
  const store = storeQuery.data;

  if (!store) {
    return <Skeleton className="h-96 w-full" />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href={ROUTES.sellerProducts}
          className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to products
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Menu Scanner
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Upload menu photos for {store.name} to extract dishes, prices, and portions.
        </p>
      </div>

      <MenuScannerWizard key={store.id} store={store} onSuccess={() => router.push(ROUTES.sellerProducts)} />
    </div>
  );
}
