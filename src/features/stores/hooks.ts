"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import type { PaginatedResponse } from "@/types/api";
import type { Store } from "@/types/store";

import { storesApi, type NearbyStoresParams, type SearchStoresParams } from "./api";

/** React Query cache keys for store data. */
export const storeKeys = {
  all: ["stores"] as const,
  nearby: (params: NearbyStoresParams) => [...storeKeys.all, "nearby", params] as const,
  search: (params: SearchStoresParams) => [...storeKeys.all, "search", params] as const,
  detail: (idOrSlug: string) => [...storeKeys.all, "detail", idOrSlug] as const,
};

export function useNearbyStores(
  params: NearbyStoresParams,
  options?: { enabled?: boolean; initialData?: PaginatedResponse<Store> }
) {
  return useQuery({
    queryKey: storeKeys.nearby(params),
    queryFn: () => storesApi.getNearby(params),
    enabled: options?.enabled ?? (Number.isFinite(params.lat) && Number.isFinite(params.lng)),
    initialData: options?.initialData,
    placeholderData: keepPreviousData,
  });
}

export function useSearchStores(
  params: SearchStoresParams,
  options?: { enabled?: boolean; initialData?: PaginatedResponse<Store> }
) {
  return useQuery({
    queryKey: storeKeys.search(params),
    queryFn: () => storesApi.search(params),
    enabled: options?.enabled ?? params.q.trim().length > 0,
    initialData: options?.initialData,
    placeholderData: keepPreviousData,
  });
}

export function useStore(idOrSlug: string, initialData?: Store) {
  return useQuery({
    queryKey: storeKeys.detail(idOrSlug),
    queryFn: () => storesApi.getByIdOrSlug(idOrSlug),
    enabled: idOrSlug.length > 0,
    initialData,
  });
}
