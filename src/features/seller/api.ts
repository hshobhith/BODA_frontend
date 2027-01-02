import { API_BASE_URL } from "@/constants/config";
import { apiClient } from "@/services/api-client";
import type { PaginatedResponse } from "@/types/api";
import type {
  CreatePosSalePayload,
  Order,
  OrderChannel,
  OrderStatus,
  SellerSalesAnalytics,
} from "@/types/order";
import type {
  FoodType,
  Product,
  ProductDeliveryType,
  ProductStatus,
  ProductVideo,
} from "@/types/product";
import type {
  StoreContactPhone,
  StoreDeliveryMode,
  StoreDeliverySpeed,
  StoreSocialLink,
  StoreStatus,
  StoreType,
  StoreWorkingHour,
} from "@/types/store";
import type { Store, StoreDeliverySettings } from "@/types/store";

/**
 * Seller-scoped transport layer. Everything here talks to `/stores/me/...`,
 * the seller product-management endpoints, and `/orders/seller/mine` — all
 * distinct from the customer-facing `features/stores`/`features/products`
 * modules, which only ever read public/approved data. React Query hooks
 * wrapping these live in `./hooks.ts`.
 */

export interface CreateStorePayload {
  name: string;
  logoUrl?: string;
  bannerUrl?: string;
  description?: string;
  storeType?: StoreType;
  businessType: string;
  gstNumber?: string;
  licenseInfo?: string;
  phone: string;
  contactPhones?: StoreContactPhone[];
  whatsappNumber?: string;
  email: string;
  websiteUrl?: string;
  socialLinks?: StoreSocialLink[];
  addressLine: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  lat: number;
  lng: number;
  visibilityType: string;
}

/** storeType is fixed at creation, so it can't be updated. */
export type UpdateStorePayload = Partial<Omit<CreateStorePayload, "storeType">>;

export interface WorkingHoursPayload {
  hours: StoreWorkingHour[];
}

export interface DeliverySettingsPayload {
  mode: StoreDeliveryMode;
  deliveryRadiusKm?: number;
  deliveryFee?: number;
  freeDeliveryThreshold?: number;
  deliverySpeed: StoreDeliverySpeed;
  customWindowNote?: string;
}

export interface UpdateStoreStatusPayload {
  status: StoreStatus;
}

export interface WhatsappConfigStatus {
  configured: boolean;
  devFallback: boolean;
  requireOtpVerification: boolean;
  apiVersion: string;
  hasOtpTemplate: boolean;
  hasNotifyTemplate: boolean;
}

export interface WhatsappSendOtpResponse {
  sent: true;
  normalizedPhone: string;
  deliveryMode: "meta_api" | "dev_fallback";
  expiresInSeconds: number;
  messageId?: string;
}

export interface StoreRequestItem {
  id: string;
  storeId: string;
  customerId?: string | null;
  customerName: string;
  customerPhone?: string | null;
  message: string;
  whatsappDispatched: boolean;
  whatsappMessageId?: string | null;
  whatsappError?: string | null;
  createdAt: string;
}

/**
 * Every `me/store*` call takes an optional `storeId` — a seller may own more
 * than one store. Omitting it falls back to the seller's first-created
 * store (matches the backend's default), which is all the `/seller` layout's
 * "does this seller have a store yet" check needs.
 */
export const sellerStoreApi = {
  listMyStores: () => apiClient.get<Store[]>("/stores/me/stores").then((r) => r.data),

  getMyStore: (storeId?: string) =>
    apiClient
      .get<Store>("/stores/me/store", { params: storeId ? { storeId } : undefined })
      .then((r) => r.data),

  createStore: (payload: CreateStorePayload) =>
    apiClient.post<Store>("/stores", payload).then((r) => r.data),

  updateStore: (payload: UpdateStorePayload, storeId?: string) =>
    apiClient
      .patch<Store>("/stores/me/store", payload, { params: storeId ? { storeId } : undefined })
      .then((r) => r.data),

  getWorkingHours: (storeId?: string) =>
    apiClient
      .get<StoreWorkingHour[]>("/stores/me/store/working-hours", {
        params: storeId ? { storeId } : undefined,
      })
      .then((r) => r.data),

  updateWorkingHours: (payload: WorkingHoursPayload, storeId?: string) =>
    apiClient
      .put<StoreWorkingHour[]>("/stores/me/store/working-hours", payload, {
        params: storeId ? { storeId } : undefined,
      })
      .then((r) => r.data),

  /** Returns just the saved settings row (its `id` is the settings' id, not the store's). */
  updateDeliverySettings: (payload: DeliverySettingsPayload, storeId?: string) =>
    apiClient
      .put<StoreDeliverySettings>("/stores/me/store/delivery-settings", payload, {
        params: storeId ? { storeId } : undefined,
      })
      .then((r) => r.data),

  updateStatus: (payload: UpdateStoreStatusPayload, storeId?: string) =>
    apiClient
      .patch<Store>("/stores/me/store/status", payload, { params: storeId ? { storeId } : undefined })
      .then((r) => r.data),

  /** Sends a rejected store back to the admin approval queue. */
  resubmit: (storeId?: string) =>
    apiClient
      .post<Store>("/stores/me/store/resubmit", undefined, {
        params: storeId ? { storeId } : undefined,
      })
      .then((r) => r.data),

  getWhatsappStatus: () =>
    apiClient.get<WhatsappConfigStatus>("/stores/me/store/whatsapp/status").then((r) => r.data),

  saveWhatsappNumber: (whatsappNumber: string, storeId?: string) =>
    apiClient
      .patch<Store>(
        "/stores/me/store/whatsapp/number",
        { whatsappNumber },
        { params: storeId ? { storeId } : undefined }
      )
      .then((r) => r.data),

  sendWhatsappOtp: (whatsappNumber: string, storeId?: string) =>
    apiClient
      .post<WhatsappSendOtpResponse>(
        "/stores/me/store/whatsapp/send-otp",
        { whatsappNumber },
        { params: storeId ? { storeId } : undefined }
      )
      .then((r) => r.data),

  verifyWhatsappOtp: (code: string, storeId?: string) =>
    apiClient
      .post<Store>(
        "/stores/me/store/whatsapp/verify-otp",
        { code },
        { params: storeId ? { storeId } : undefined }
      )
      .then((r) => r.data),

  updateWhatsappPreferences: (enabled: boolean, storeId?: string) =>
    apiClient
      .patch<Store>(
        "/stores/me/store/whatsapp/preferences",
        { enabled },
        { params: storeId ? { storeId } : undefined }
      )
      .then((r) => r.data),

  listStoreRequests: (storeId?: string, params?: { page?: number; limit?: number }) =>
    apiClient
      .get<PaginatedResponse<StoreRequestItem>>("/stores/me/store/requests", {
        params: { ...(storeId ? { storeId } : {}), ...params },
      })
      .then((r) => r.data),
};

export interface SellerProductListParams {
  search?: string;
  categoryId?: string;
  status?: ProductStatus;
  page?: number;
  limit?: number;
}

export interface ProductImageInput {
  url: string;
  sortOrder?: number;
}

export interface ProductVariantInput {
  id?: string;
  name: string;
  sku?: string;
  priceDelta: number;
  stockQuantity: number;
}

export interface CreateProductPayload {
  name: string;
  description?: string;
  categoryId: string;
  sku?: string;
  barcode?: string;
  brand?: string;
  price: number;
  discountPrice?: number;
  taxRate?: number;
  hsnCode?: string;
  costPrice?: number;
  stockQuantity: number;
  lowStockThreshold?: number;
  weight?: number;
  deliveryType?: ProductDeliveryType;
  returnPolicy?: string;
  tags?: string[];
  images?: ProductImageInput[];
  videos?: ProductVideo[];
  variants?: ProductVariantInput[];
  trackInventory?: boolean;
  isAvailable?: boolean;
  /** null clears the value on update. */
  foodType?: FoodType | null;
  preparationTimeMins?: number | null;
  /** Send ids back for existing groups/options to keep customers' cart lines valid. */
  addonGroups?: ProductAddonGroupInput[];
  requiresPrescription?: boolean;
  composition?: string | null;
  expiryDate?: string | null;
  durationMins?: number | null;
  priceUnit?: string | null;
}

export interface ProductAddonGroupInput {
  id?: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  options: { id?: string; name: string; price: number; isAvailable: boolean }[];
}

export type UpdateProductPayload = Partial<CreateProductPayload>;

/** Catalogue details for a scanned barcode — never price or stock, which are per store. */
export interface ProductSuggestion {
  name: string;
  brand: string | null;
  description: string | null;
  categoryId: string | null;
  weight: number | null;
  tags: string[];
  images: ProductImageInput[];
  composition: string | null;
  requiresPrescription: boolean;
}

/** `GET /products/barcode/:code` — BODA's own catalogue first, then Open Food Facts. */
export interface BarcodeLookupResult {
  barcode: string;
  /** null when neither source knows the barcode. */
  source: "boda" | "openfoodfacts" | null;
  /** This store already lists the barcode. */
  existingProduct: { id: string; name: string } | null;
  suggestion: ProductSuggestion | null;
  /** Credit line to show when the data comes from Open Food Facts. */
  attribution: string | null;
}

export interface AdjustStockPayload {
  variantId?: string;
  changeQty: number;
  reason: string;
  note?: string;
}

export interface DuplicateProductPayload {
  newName?: string;
}

export interface AiStatusInfo {
  configured: boolean;
  model: string;
}

export interface ExtractedMenuItem {
  menuSection: string;
  name: string;
  description: string | null;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  price: number;
  foodType: FoodType | null;
  preparationTimeMins: number | null;
  variants: { name: string; priceDelta: number; stockQuantity: number }[];
  addonGroups: ProductAddonGroupInput[];
  tags: string[];
}

export interface ScanMenuResult {
  menuTitle: string | null;
  summary: string;
  items: ExtractedMenuItem[];
}

export interface NormalizedCropBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SuggestedCatalogProduct {
  name: string;
  brand: string | null;
  description: string | null;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  price: number;
  discountPrice: number | null;
  stockQuantity: number;
  trackInventory: boolean;
  weight: number | null;
  barcode: string | null;
  tags: string[];
  foodType: FoodType | null;
  preparationTimeMins: number | null;
  requiresPrescription: boolean;
  composition: string | null;
  variants: { name: string; priceDelta: number; stockQuantity: number }[];
  sourceImageIndex: number | null;
  imageUrl: string | null;
  cropBox: NormalizedCropBox | null;
}

export interface CatalogChatMessageInput {
  role: "user" | "assistant";
  content: string;
}

export interface CatalogChatResult {
  reply: string;
  uploadedImageUrls: string[];
  suggestedProducts: SuggestedCatalogProduct[];
}

export interface BulkCreateProductsResult {
  createdCount: number;
  products: Product[];
}

/**
 * Shape of `GET /products/:id/inventory-history` entries — not confirmed
 * against a live response at the time this was written (only the endpoint
 * shape was confirmed), so kept loose enough that unexpected extra/missing
 * fields don't break rendering.
 */
export interface InventoryHistoryEntry {
  id: string;
  productId: string;
  variantId?: string | null;
  changeQty: number;
  reason: string;
  previousQty?: number;
  newQty?: number;
  actorId?: string | null;
  note?: string | null;
  createdAt: string;
  product?: { id: string; name: string; sku?: string | null } | null;
  variant?: { id: string; name: string } | null;
  changedBy?: { id: string; fullName: string } | null;
}

export const sellerProductsApi = {
  listMine: (storeId: string, params?: SellerProductListParams) =>
    apiClient
      .get<PaginatedResponse<Product>>(`/products/mine/store/${storeId}`, { params })
      .then((r) => r.data),

  getMineById: (id: string) =>
    apiClient.get<Product>(`/products/mine/${id}`).then((r) => r.data),

  create: (storeId: string, payload: CreateProductPayload) =>
    apiClient.post<Product>(`/products/store/${storeId}`, payload).then((r) => r.data),

  bulkCreate: (storeId: string, items: CreateProductPayload[]) =>
    apiClient
      .post<BulkCreateProductsResult>(`/products/store/${storeId}/bulk`, { items })
      .then((r) => r.data),

  getAiStatus: () =>
    apiClient.get<AiStatusInfo>("/products/ai/status").then((r) => r.data),

  scanMenu: (storeId: string, files: File[], instructions?: string) => {
    const formData = new FormData();
    for (const file of files) {
      formData.append("images", file);
    }
    if (instructions?.trim()) {
      formData.append("instructions", instructions.trim());
    }
    return apiClient
      .post<ScanMenuResult>(`/products/store/${storeId}/ai/scan-menu`, formData, {
        headers: { "Content-Type": undefined },
      })
      .then((r) => r.data);
  },

  aiCatalogChat: (storeId: string, files: File[], messages: CatalogChatMessageInput[]) => {
    const formData = new FormData();
    for (const file of files) {
      formData.append("images", file);
    }
    formData.append("messages", JSON.stringify(messages));
    return apiClient
      .post<CatalogChatResult>(`/products/store/${storeId}/ai/chat`, formData, {
        headers: { "Content-Type": undefined },
      })
      .then((r) => ({
        ...r.data,
        uploadedImageUrls: r.data.uploadedImageUrls.map(resolveUploadUrl),
        suggestedProducts: r.data.suggestedProducts.map((p) => ({
          ...p,
          imageUrl: p.imageUrl ? resolveUploadUrl(p.imageUrl) : null,
        })),
      }));
  },

  lookupBarcode: (code: string, storeId: string) =>
    apiClient
      .get<BarcodeLookupResult>(`/products/barcode/${encodeURIComponent(code)}`, { params: { storeId } })
      .then((r) => {
        const suggestion = r.data.suggestion;
        // Photos copied from Open Food Facts come back as our relative /uploads paths.
        return suggestion
          ? {
              ...r.data,
              suggestion: {
                ...suggestion,
                images: suggestion.images.map((image) => ({ ...image, url: resolveUploadUrl(image.url) })),
              },
            }
          : r.data;
      }),

  update: (id: string, payload: UpdateProductPayload) =>
    apiClient.patch<Product>(`/products/${id}`, payload).then((r) => r.data),

  archive: (id: string) =>
    apiClient.patch<Product>(`/products/${id}/archive`).then((r) => r.data),

  duplicate: (id: string, payload?: DuplicateProductPayload) =>
    apiClient.post<Product>(`/products/${id}/duplicate`, payload ?? {}).then((r) => r.data),

  adjustStock: (id: string, payload: AdjustStockPayload) =>
    apiClient.patch<Product>(`/products/${id}/adjust-stock`, payload).then((r) => r.data),

  getLowStock: (storeId: string) =>
    apiClient.get<Product[]>(`/products/store/${storeId}/low-stock`).then((r) => r.data),

  getExpiring: (storeId: string, days = 30) =>
    apiClient
      .get<Product[]>(`/products/store/${storeId}/expiring`, { params: { days } })
      .then((r) => r.data),

  getStoreInventoryHistory: (
    storeId: string,
    params?: { page?: number; limit?: number; reason?: string }
  ) =>
    apiClient
      .get<PaginatedResponse<InventoryHistoryEntry>>(`/products/store/${storeId}/inventory-history`, {
        params,
      })
      .then((r) => r.data),

  getInventoryHistory: (id: string, params?: { page?: number; limit?: number }) =>
    apiClient
      .get<PaginatedResponse<InventoryHistoryEntry>>(`/products/${id}/inventory-history`, {
        params,
      })
      .then((r) => r.data),
};

export interface SellerOrderListParams {
  status?: OrderStatus;
  channel?: OrderChannel;
  from?: string;
  to?: string;
  search?: string;
  page?: number;
  limit?: number;
  /** Narrows to one owned store; omitted, orders from every owned store are returned. */
  storeId?: string;
}

export interface SellerAnalyticsParams {
  storeId?: string;
  months?: number;
  from?: string;
  to?: string;
}

export const sellerOrdersApi = {
  listMine: (params?: SellerOrderListParams) =>
    apiClient
      .get<PaginatedResponse<Order>>("/orders/seller/mine", { params })
      .then((r) => r.data),

  getAnalytics: (params?: SellerAnalyticsParams) =>
    apiClient
      .get<SellerSalesAnalytics>("/orders/seller/analytics", { params })
      .then((r) => r.data),

  exportCsv: async (params?: SellerOrderListParams) => {
    const response = await apiClient.get<Blob>("/orders/seller/export.csv", {
      params,
      responseType: "blob",
    });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = `boda-sales-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  /** Records an in-person sale — creates a real (already delivered/paid) order. */
  createPosSale: (storeId: string, payload: CreatePosSalePayload) =>
    apiClient.post<Order>(`/orders/store/${storeId}/pos`, payload).then((r) => r.data),
};

export interface UploadImageResponse {
  url: string;
}

/**
 * `POST /uploads/image` returns a *relative* path (e.g.
 * `/uploads/products/<hash>-name.png`), not a fully-qualified URL —
 * confirmed live. Passed straight into `next/image`, a relative path
 * resolves against the frontend's own origin (`/uploads/...` on port 3000)
 * instead of the backend that actually serves it, which 400s from the
 * `/_next/image` optimizer route. Every other image URL already in the app
 * (store logos, seeded product photos) happens to come back absolute, so
 * this only bites freshly-uploaded images — resolved here, once, so every
 * caller of `uploadImage` gets a URL that just works.
 */
export function resolveUploadUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, "");
  return `${origin}${url.startsWith("/") ? "" : "/"}${url}`;
}

export const uploadsApi = {
  uploadImage: (file: File, folder?: string) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient
      .post<UploadImageResponse>("/uploads/image", formData, {
        params: folder ? { folder } : undefined,
        // Deliberately NOT setting Content-Type: multipart/form-data here.
        // The apiClient instance defaults every request to
        // "Content-Type: application/json" (see services/api-client.ts), and
        // a fixed "multipart/form-data" string has no `boundary` parameter,
        // which makes the backend's multipart parser reject the body with a
        // 400 (confirmed live — this exact bug was hit and fixed during
        // testing). Setting it to `undefined` lets axios detect the
        // `FormData` payload and generate the correct
        // "multipart/form-data; boundary=..." header itself.
        headers: { "Content-Type": undefined },
      })
      .then((r) => ({ url: resolveUploadUrl(r.data.url) }));
  },
};
