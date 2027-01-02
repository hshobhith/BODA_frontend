"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock,
  MessageCircle,
  PackageSearch,
  Plus,
  ReceiptText,
  ShieldAlert,
} from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { AnalyticsOverview } from "@/features/seller/components/analytics-overview";
import { RecordOfflineSaleDialog } from "@/features/seller/components/record-offline-sale-dialog";
import { StoreRejectedNotice } from "@/features/seller/components/store-rejected-notice";
import { StoreShareCard } from "@/features/seller/components/store-share-card";
import { WhatsappVerificationCard } from "@/features/seller/components/whatsapp-verification-card";
import {
  useMyStore,
  useSelectedStoreId,
  useSellerOrders,
  useStoreRequests,
} from "@/features/seller/hooks";
import { OrderCard } from "@/features/orders/components/order-card";
import type { Store } from "@/types/store";

function StoreApprovalBanner({ store }: { store: Store }) {
  if (store.approvalStatus === "pending") {
    return (
      <Alert>
        <Clock />
        <AlertTitle>Pending admin approval</AlertTitle>
        <AlertDescription>
          Your store is under review. You can keep setting up products and hours in the meantime —
          they&apos;ll be ready to go the moment you&apos;re approved.
        </AlertDescription>
      </Alert>
    );
  }

  if (store.approvalStatus === "rejected") {
    return <StoreRejectedNotice store={store} />;
  }

  if (store.approvalStatus === "suspended") {
    return (
      <Alert variant="destructive">
        <ShieldAlert />
        <AlertTitle>Store suspended</AlertTitle>
        <AlertDescription>
          Your store has been suspended and isn&apos;t visible to shoppers. Contact support for
          details.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert>
      <CheckCircle2 />
      <AlertTitle>You&apos;re approved and live</AlertTitle>
      <AlertDescription>Shoppers can find and order from {store.name}.</AlertDescription>
    </Alert>
  );
}

export default function SellerDashboardPage() {
  const [posOpen, setPosOpen] = useState(false);
  const selectedStoreId = useSelectedStoreId();
  const storeQuery = useMyStore(Boolean(selectedStoreId), selectedStoreId);
  const recentOrdersQuery = useSellerOrders({ limit: 5, storeId: selectedStoreId });
  const requestsQuery = useStoreRequests(selectedStoreId, { limit: 5 });
  const store = storeQuery.data;

  if (!store) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const isService = store.storeType === "service";
  const recentOrders = recentOrdersQuery.data?.data ?? [];
  const customerRequests = requestsQuery.data?.data ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{store.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isService
              ? "Manage your service bookings, billing, and schedule."
              : "Here's how your store is doing."}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Button type="button" size="sm" onClick={() => setPosOpen(true)} className="gap-1.5">
            <ReceiptText className="size-4" />
            New POS bill
          </Button>
          <Button asChild size="sm" variant="outline" className="gap-1.5">
            <Link href={ROUTES.sellerAnalytics}>
              <BarChart3 className="size-4" />
              Sales &amp; Billing
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline" className="gap-1.5">
            <Link href={ROUTES.sellerOrders}>
              <ClipboardList className="size-4" />
              {isService ? "Bookings" : "Orders"}
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline" className="gap-1.5">
            <Link href={ROUTES.sellerProductNew}>
              <Plus className="size-4" />
              {isService ? "Add service" : "Add product"}
            </Link>
          </Button>
        </div>
      </div>

      <StoreApprovalBanner store={store} />

      <WhatsappVerificationCard key={`wa-${store.id}`} store={store} compact />

      {/* Keyed by store so switching stores resets the QR/banner state with the link. */}
      <StoreShareCard key={store.id} store={store} />

      <AnalyticsOverview storeId={store.id} />

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">Customer requests</h2>
        </div>
        {requestsQuery.isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : customerRequests.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border py-8 text-center text-muted-foreground">
            <MessageCircle className="size-6" />
            <p className="text-sm">No customer requests yet.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {customerRequests.map((req) => (
              <Card key={req.id}>
                <CardContent className="flex flex-col gap-1.5 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-medium text-foreground">
                      {req.customerName}
                      {req.customerPhone && (
                        <span className="ml-2 font-normal text-muted-foreground">
                          {req.customerPhone}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {req.whatsappDispatched && (
                        <Badge variant="secondary" className="text-xs">
                          Sent to WhatsApp
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {new Date(req.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                    {req.message}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">Recent orders</h2>
          <Button asChild variant="ghost" size="sm">
            <Link href={ROUTES.sellerOrders}>View all</Link>
          </Button>
        </div>
        {recentOrdersQuery.isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : recentOrders.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
            <PackageSearch className="size-8" />
            <p className="text-sm">No orders yet.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {recentOrders.map((order) => (
              <OrderCard key={order.id} order={order} showCustomer />
            ))}
          </div>
        )}
      </div>

      <RecordOfflineSaleDialog storeId={store.id} open={posOpen} onOpenChange={setPosOpen} />
    </div>
  );
}
