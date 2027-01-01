import type { Metadata } from "next";
import { Suspense } from "react";

import { StoreCardSkeleton } from "@/components/shared/store-card-skeleton";
import { APP_NAME } from "@/constants/config";
import { ROUTES } from "@/constants/routes";
import { fetchPublicStores } from "@/lib/server-api";
import { STORE_TYPE_META, type StoreType } from "@/types/store";
import { StoresView } from "./stores-view";

interface StoresPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstStr(val: string | string[] | undefined): string | undefined {
  return Array.isArray(val) ? val[0] : val;
}

export const metadata: Metadata = {
  title: "Stores",
  description: `Search and browse local retail shops, restaurants, pharmacies, and service providers on ${APP_NAME}.`,
  alternates: { canonical: ROUTES.stores },
  openGraph: { url: ROUTES.stores },
};

function StoresPageFallback() {
  return (
    <div className="mx-auto grid w-full max-w-7xl grid-cols-2 gap-4 px-4 py-8 sm:grid-cols-3 sm:px-6 lg:grid-cols-4 lg:px-8">
      {Array.from({ length: 8 }).map((_, i) => (
        <StoreCardSkeleton key={i} />
      ))}
    </div>
  );
}

export default async function StoresPage({ searchParams }: StoresPageProps) {
  const sp = await searchParams;
  const q = firstStr(sp.q) ?? "";
  const page = Math.max(1, Number(firstStr(sp.page)) || 1);
  const rawType = firstStr(sp.type);
  const storeType =
    rawType && rawType in STORE_TYPE_META ? (rawType as StoreType) : undefined;

  const initialSignature = JSON.stringify({ q, page, storeType });
  const initialStores = await fetchPublicStores({
    q: q.trim() || undefined,
    storeType,
    page,
    limit: 12,
  });

  return (
    <Suspense fallback={<StoresPageFallback />}>
      <StoresView
        initialStores={initialStores ?? undefined}
        initialSignature={initialSignature}
      />
    </Suspense>
  );
}
