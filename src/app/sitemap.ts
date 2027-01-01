import type { MetadataRoute } from "next";

import { PUBLIC_APP_URL } from "@/constants/config";
import { ROUTES } from "@/constants/routes";
import {
  fetchAllApprovedStoresForSitemap,
  fetchAllPublicProductsForSitemap,
} from "@/lib/server-api";

/** Render dynamically at request time so Docker build never caches an empty sitemap; underlying fetches still use Next cache. */
export const dynamic = "force-dynamic";

const STATIC_PAGES: {
  path: string;
  priority: number;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
}[] = [
  { path: ROUTES.home, priority: 1.0, changeFrequency: "daily" },
  { path: ROUTES.stores, priority: 0.9, changeFrequency: "daily" },
  { path: ROUTES.products, priority: 0.9, changeFrequency: "daily" },
  { path: ROUTES.categories, priority: 0.8, changeFrequency: "weekly" },
  { path: ROUTES.sell, priority: 0.8, changeFrequency: "monthly" },
  { path: ROUTES.sellerGuide, priority: 0.6, changeFrequency: "monthly" },
  { path: ROUTES.about, priority: 0.5, changeFrequency: "monthly" },
  { path: ROUTES.howItWorks, priority: 0.5, changeFrequency: "monthly" },
  { path: ROUTES.contact, priority: 0.4, changeFrequency: "monthly" },
  { path: ROUTES.help, priority: 0.4, changeFrequency: "monthly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = STATIC_PAGES.map((page) => ({
    url: `${PUBLIC_APP_URL}${page.path === "/" ? "" : page.path}`,
    lastModified: now,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));

  try {
    const [stores, products] = await Promise.all([
      fetchAllApprovedStoresForSitemap(300),
      fetchAllPublicProductsForSitemap(300),
    ]);

    for (const store of stores) {
      entries.push({
        url: `${PUBLIC_APP_URL}${ROUTES.storeDetail(store.slug)}`,
        lastModified: store.updatedAt ? new Date(store.updatedAt) : now,
        changeFrequency: "daily",
        priority: 0.7,
      });
    }

    for (const product of products) {
      const storeSlug = product.store?.slug;
      if (!storeSlug) continue;
      entries.push({
        url: `${PUBLIC_APP_URL}${ROUTES.storeProductDetail(storeSlug, product.slug || product.id)}`,
        lastModified: product.updatedAt ? new Date(product.updatedAt) : now,
        changeFrequency: "daily",
        priority: 0.8,
      });
    }
  } catch {
    // API down — ship the static part; the next rebuild picks stores/products up.
  }

  return entries;
}
