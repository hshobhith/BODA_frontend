import type { Metadata } from "next";

import { APP_NAME, PUBLIC_APP_URL } from "@/constants/config";
import { ROUTES } from "@/constants/routes";
import { tracksStock } from "@/features/products/availability";
import { fetchPublicProduct } from "@/lib/server-api";
import type { Product } from "@/types/product";
import { ProductDetailClient } from "./product-detail-client";

interface ProductPageProps {
  params: Promise<{ slug: string; productId: string }>;
}

function summarizeProduct(product: Product): string {
  const effectivePrice =
    typeof product.discountPrice === "number" && product.discountPrice < product.price
      ? product.discountPrice
      : product.price;
  const priceText = `₹${effectivePrice.toLocaleString("en-IN")}`;
  const storePlace = product.store?.city ? ` in ${product.store.city}` : "";
  const rawDesc = product.description?.trim().replace(/\s+/g, " ");
  if (rawDesc) {
    const combined = `${rawDesc} — ${priceText} at ${product.store?.name ?? APP_NAME}${storePlace}.`;
    return combined.length > 160 ? `${combined.slice(0, 157)}...` : combined;
  }
  return `Buy ${product.name} at ${priceText} from ${product.store?.name ?? APP_NAME}${storePlace} on ${APP_NAME}.`;
}

function buildProductJsonLd(product: Product, canonicalUrl: string, storeUrl: string) {
  const effectivePrice =
    typeof product.discountPrice === "number" && product.discountPrice < product.price
      ? product.discountPrice
      : product.price;
  const sortedImages = [...(product.images ?? [])]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((img) => img.url);
  const inStock =
    product.status === "active" &&
    (!tracksStock(product) ||
      product.stockQuantity > 0 ||
      Boolean(product.variants?.some((v) => v.stockQuantity > 0)));

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: summarizeProduct(product),
    image: sortedImages.length > 0 ? sortedImages : [`${PUBLIC_APP_URL}/brand/boda-og.png`],
    sku: product.sku || product.id,
    url: canonicalUrl,
    ...(product.brand ? { brand: { "@type": "Brand", name: product.brand } } : {}),
    ...(product.category?.name ? { category: product.category.name } : {}),
    offers: {
      "@type": "Offer",
      url: canonicalUrl,
      priceCurrency: "INR",
      price: effectivePrice.toFixed(2),
      availability: inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      seller: {
        "@type": "Organization",
        name: product.store?.name || APP_NAME,
        url: storeUrl,
      },
    },
    ...(product.reviewCount && product.reviewCount > 0 && product.avgRating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(product.avgRating).toFixed(1),
            reviewCount: product.reviewCount,
          },
        }
      : {}),
  };
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug, productId } = await params;
  const product = await fetchPublicProduct(productId);
  if (!product) {
    return {
      title: "Product not found",
      robots: { index: false, follow: false },
    };
  }

  const storeSlug = product.store?.slug || slug;
  const canonicalPath = ROUTES.storeProductDetail(storeSlug, product.slug || product.id);
  const citySuffix = product.store?.city ? ` in ${product.store.city}` : "";
  const title = `${product.name}${product.store?.name ? ` - ${product.store.name}` : ""}${citySuffix}`;
  const description = summarizeProduct(product);
  const primaryImage =
    [...(product.images ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)[0]?.url ||
    product.store?.logoUrl ||
    "/brand/boda-og.png";

  return {
    title,
    description,
    keywords: [
      product.name,
      product.brand,
      product.category?.name,
      product.store?.name,
      product.store?.city,
      APP_NAME,
    ].filter((v): v is string => Boolean(v)),
    alternates: { canonical: canonicalPath },
    openGraph: {
      type: "website",
      url: canonicalPath,
      title: `${title} | ${APP_NAME}`,
      description,
      images: [{ url: primaryImage, alt: product.name }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${APP_NAME}`,
      description,
      images: [primaryImage],
    },
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug, productId } = await params;
  const product = await fetchPublicProduct(productId);

  const storeSlug = product?.store?.slug || slug;
  const canonicalPath = product
    ? ROUTES.storeProductDetail(storeSlug, product.slug || product.id)
    : ROUTES.storeProductDetail(slug, productId);
  const canonicalUrl = `${PUBLIC_APP_URL}${canonicalPath}`;
  const storeUrl = `${PUBLIC_APP_URL}${ROUTES.storeDetail(storeSlug)}`;

  const breadcrumbJsonLd = product
    ? {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: PUBLIC_APP_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: product.store?.name || storeSlug,
            item: storeUrl,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: product.name,
            item: canonicalUrl,
          },
        ],
      }
    : null;

  return (
    <>
      {product && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(
              buildProductJsonLd(product, canonicalUrl, storeUrl)
            ).replace(/</g, "\\u003c"),
          }}
        />
      )}
      {breadcrumbJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <ProductDetailClient
        slug={slug}
        productId={productId}
        initialProduct={product ?? undefined}
      />
    </>
  );
}
