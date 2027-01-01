import { SERVER_API_BASE_URL } from "@/constants/config";
import type { PaginatedResponse } from "@/types/api";
import type { Category } from "@/types/category";
import type { Product } from "@/types/product";
import type { Store, StoreType } from "@/types/store";

const DEFAULT_REVALIDATE_SECONDS = 300;
const SITEMAP_PAGE_SIZE = 100;
const MAX_SITEMAP_PAGES = 100;

async function fetchPublicJson<T>(
  path: string,
  revalidate: number = DEFAULT_REVALIDATE_SECONDS
): Promise<T | null> {
  try {
    const response = await fetch(`${SERVER_API_BASE_URL}${path}`, {
      next: { revalidate },
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { data?: T };
    return body.data ?? null;
  } catch {
    return null;
  }
}

export async function fetchStoreBySlug(
  idOrSlug: string,
  revalidate = DEFAULT_REVALIDATE_SECONDS
): Promise<Store | null> {
  return fetchPublicJson<Store>(`/stores/${encodeURIComponent(idOrSlug)}`, revalidate);
}

export async function fetchPublicProduct(
  idOrSlug: string,
  revalidate = DEFAULT_REVALIDATE_SECONDS
): Promise<Product | null> {
  return fetchPublicJson<Product>(`/products/${encodeURIComponent(idOrSlug)}`, revalidate);
}

export async function fetchCategoryTree(
  revalidate = 3600
): Promise<Category[] | null> {
  return fetchPublicJson<Category[]>("/categories/tree", revalidate);
}

export interface PublicProductQuery {
  search?: string;
  categoryId?: string;
  storeId?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: string;
  page?: number;
  limit?: number;
}

export async function fetchPublicProducts(
  query: PublicProductQuery = {},
  revalidate = DEFAULT_REVALIDATE_SECONDS
): Promise<PaginatedResponse<Product> | null> {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.categoryId) params.set("categoryId", query.categoryId);
  if (query.storeId) params.set("storeId", query.storeId);
  if (query.brand) params.set("brand", query.brand);
  if (typeof query.minPrice === "number") params.set("minPrice", String(query.minPrice));
  if (typeof query.maxPrice === "number") params.set("maxPrice", String(query.maxPrice));
  if (query.sortBy) params.set("sortBy", query.sortBy);
  if (typeof query.page === "number") params.set("page", String(query.page));
  if (typeof query.limit === "number") {
    params.set("limit", String(Math.min(100, Math.max(1, query.limit))));
  }
  const qs = params.toString();
  return fetchPublicJson<PaginatedResponse<Product>>(
    `/products${qs ? `?${qs}` : ""}`,
    revalidate
  );
}

export async function fetchStoreProducts(
  storeId: string,
  query: { page?: number; limit?: number; foodType?: string } = {},
  revalidate = DEFAULT_REVALIDATE_SECONDS
): Promise<PaginatedResponse<Product> | null> {
  const params = new URLSearchParams();
  if (typeof query.page === "number") params.set("page", String(query.page));
  if (typeof query.limit === "number") {
    params.set("limit", String(Math.min(100, Math.max(1, query.limit))));
  }
  if (query.foodType) params.set("foodType", query.foodType);
  const qs = params.toString();
  return fetchPublicJson<PaginatedResponse<Product>>(
    `/products/store/${encodeURIComponent(storeId)}${qs ? `?${qs}` : ""}`,
    revalidate
  );
}

export async function fetchPublicStores(
  query: { q?: string; storeType?: StoreType; page?: number; limit?: number } = {},
  revalidate = DEFAULT_REVALIDATE_SECONDS
): Promise<PaginatedResponse<Store> | null> {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.storeType) params.set("storeType", query.storeType);
  if (typeof query.page === "number") params.set("page", String(query.page));
  if (typeof query.limit === "number") {
    params.set("limit", String(Math.min(100, Math.max(1, query.limit))));
  }
  const qs = params.toString();
  return fetchPublicJson<PaginatedResponse<Store>>(
    `/stores/search${qs ? `?${qs}` : ""}`,
    revalidate
  );
}

export async function fetchAllApprovedStoresForSitemap(
  revalidate = 3600
): Promise<Store[]> {
  const stores: Store[] = [];
  for (let page = 1; page <= MAX_SITEMAP_PAGES; page++) {
    const res = await fetchPublicStores({ page, limit: SITEMAP_PAGE_SIZE }, revalidate);
    if (!res?.data?.length) break;
    stores.push(...res.data);
    if (page >= (res.meta?.totalPages ?? 0)) break;
  }
  return stores;
}

export async function fetchAllPublicProductsForSitemap(
  revalidate = 3600
): Promise<Product[]> {
  const products: Product[] = [];
  for (let page = 1; page <= MAX_SITEMAP_PAGES; page++) {
    const res = await fetchPublicProducts({ page, limit: SITEMAP_PAGE_SIZE }, revalidate);
    if (!res?.data?.length) break;
    products.push(...res.data);
    if (page >= (res.meta?.totalPages ?? 0)) break;
  }
  return products;
}
