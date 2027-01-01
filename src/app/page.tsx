import type { Metadata } from "next";

import { APP_DESCRIPTION, APP_NAME } from "@/constants/config";
import { fetchCategoryTree, fetchPublicProducts, fetchPublicStores } from "@/lib/server-api";
import { HomeView } from "./home-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    absolute: `${APP_NAME} — Hyperlocal Marketplace`,
  },
  description: APP_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { url: "/" },
};

export default async function HomePage() {
  const [initialCategories, initialStores, initialTrending] = await Promise.all([
    fetchCategoryTree(),
    fetchPublicStores({ limit: 8 }),
    fetchPublicProducts({ sortBy: "newest", limit: 10 }),
  ]);

  return (
    <HomeView
      initialCategories={initialCategories ?? undefined}
      initialStores={initialStores ?? undefined}
      initialTrending={initialTrending ?? undefined}
    />
  );
}
