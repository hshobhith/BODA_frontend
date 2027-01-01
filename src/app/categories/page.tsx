import type { Metadata } from "next";

import { APP_NAME } from "@/constants/config";
import { ROUTES } from "@/constants/routes";
import { fetchCategoryTree } from "@/lib/server-api";
import { CategoriesClient } from "./categories-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Categories",
  description: `Browse local stores, groceries, restaurants, pharmacies, and services by category on ${APP_NAME}.`,
  alternates: { canonical: ROUTES.categories },
  openGraph: { url: ROUTES.categories },
};

export default async function CategoriesPage() {
  const categories = await fetchCategoryTree();
  return <CategoriesClient initialCategories={categories ?? undefined} />;
}
