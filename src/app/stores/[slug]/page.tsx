import type { Metadata } from "next";

import { ROUTES } from "@/constants/routes";
import { fetchStoreBySlug, fetchStoreProducts } from "@/lib/server-api";
import { StoreDetailClient } from "./store-detail-client";

interface StorePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: StorePageProps): Promise<Metadata> {
  const { slug } = await params;
  const store = await fetchStoreBySlug(slug);
  const canonicalPath = ROUTES.storeDetail(store?.slug || slug);
  return {
    alternates: { canonical: canonicalPath },
    openGraph: { url: canonicalPath },
  };
}

export default async function StoreDetailPage({ params }: StorePageProps) {
  const { slug } = await params;
  const store = await fetchStoreBySlug(slug);
  const initialProducts = store
    ? await fetchStoreProducts(store.id, { page: 1, limit: 12 })
    : null;

  return (
    <StoreDetailClient
      slug={slug}
      initialStore={store ?? undefined}
      initialProducts={initialProducts ?? undefined}
    />
  );
}
