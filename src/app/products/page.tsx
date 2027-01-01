import type { Metadata } from "next";
import { Suspense } from "react";

import { ProductCardSkeleton } from "@/components/shared/product-card-skeleton";
import { APP_NAME } from "@/constants/config";
import { ROUTES } from "@/constants/routes";
import { fetchCategoryTree, fetchPublicProducts } from "@/lib/server-api";
import { ProductsView } from "./products-view";

interface ProductsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstStr(val: string | string[] | undefined): string | undefined {
  return Array.isArray(val) ? val[0] : val;
}

export async function generateMetadata({
  searchParams,
}: ProductsPageProps): Promise<Metadata> {
  const sp = await searchParams;
  const search = firstStr(sp.search)?.trim();
  const hasFacet = Boolean(
    firstStr(sp.categoryId) ||
      firstStr(sp.brand) ||
      firstStr(sp.minPrice) ||
      firstStr(sp.maxPrice) ||
      firstStr(sp.sortBy) ||
      firstStr(sp.page)
  );

  if (search) {
    return {
      title: `${search} — Products`,
      description: `Shop "${search}" across verified local sellers on ${APP_NAME}.`,
      robots: { index: false, follow: true },
    };
  }

  return {
    title: "Products",
    description: `Browse and filter groceries, meals, pharmacy essentials, and local services on ${APP_NAME}.`,
    alternates: { canonical: ROUTES.products },
    openGraph: { url: ROUTES.products },
    ...(hasFacet ? { robots: { index: false, follow: true } } : {}),
  };
}

function ProductsPageFallback() {
  return (
    <div className="mx-auto grid w-full max-w-7xl grid-cols-2 gap-4 px-4 py-8 sm:grid-cols-3 sm:px-6 lg:grid-cols-4 lg:px-8">
      {Array.from({ length: 12 }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const sp = await searchParams;
  const search = firstStr(sp.search) ?? undefined;
  const categoryId = firstStr(sp.categoryId) ?? undefined;
  const brand = firstStr(sp.brand) ?? undefined;
  const minPrice = firstStr(sp.minPrice) ?? null;
  const maxPrice = firstStr(sp.maxPrice) ?? null;
  const sortBy = firstStr(sp.sortBy) ?? undefined;
  const page = Math.max(1, Number(firstStr(sp.page)) || 1);

  const initialSignature = JSON.stringify({
    search,
    categoryId,
    brand,
    minPrice,
    maxPrice,
    sortBy,
    page,
  });

  const [initialProducts, initialCategories] = await Promise.all([
    fetchPublicProducts({
      search,
      categoryId,
      brand,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      sortBy,
      page,
      limit: 20,
    }),
    fetchCategoryTree(),
  ]);

  return (
    <Suspense fallback={<ProductsPageFallback />}>
      <ProductsView
        initialProducts={initialProducts ?? undefined}
        initialCategories={initialCategories ?? undefined}
        initialSignature={initialSignature}
      />
    </Suspense>
  );
}
