"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Download, Phone, XCircle } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { OrderItemsTable } from "@/features/orders/components/order-items-table";
import { OrderStatusBadge } from "@/features/orders/components/order-status-badge";
import { OrderStatusControl } from "@/features/orders/components/order-status-control";
import { OrderTimeline } from "@/features/orders/components/order-timeline";
import { PrescriptionPanel } from "@/features/orders/components/prescription-panel";
import { useCancelOrder, useDownloadInvoice, useOrder, useOrderTimeline } from "@/features/orders/hooks";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { useAuthStore } from "@/store/auth-store";
import { PAYMENT_METHOD_LABEL } from "@/types/order";

// Restaurants start cooking once an order is being prepared (mirrors the backend rule).
const CANCELLABLE_STATUSES = new Set(["new", "processing"]);
const RESTAURANT_CANCELLABLE_STATUSES = new Set(["new"]);

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const hasMounted = useHasMounted();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const user = useAuthStore((state) => state.user);
  const role = user?.role;

  const orderQuery = useOrder(params.id);
  const timelineQuery = useOrderTimeline(params.id);
  const cancelOrder = useCancelOrder();
  const downloadInvoice = useDownloadInvoice();

  useEffect(() => {
    if (hasMounted && !isAuthenticated) {
      router.replace(
        `${ROUTES.login}?redirect=${encodeURIComponent(ROUTES.orderDetail(params.id))}`
      );
    }
  }, [hasMounted, isAuthenticated, router, params.id]);

  if (!hasMounted || !isAuthenticated || orderQuery.isLoading) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-10">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const order = orderQuery.data;

  if (orderQuery.isError || !order) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-3 px-4 py-16 text-center">
        <h1 className="text-xl font-semibold text-foreground">Order not found</h1>
        <Button onClick={() => router.push(ROUTES.orders)}>Back to orders</Button>
      </div>
    );
  }

  const storeType = order.store.storeType;
  const isOwningSeller =
    role === "seller" && (!order.store.sellerId || order.store.sellerId === user?.id);
  const isSellerOrAdmin = role === "admin" || isOwningSeller;
  const canCancel = (
    storeType === "restaurant" && role === "customer"
      ? RESTAURANT_CANCELLABLE_STATUSES
      : CANCELLABLE_STATUSES
  ).has(order.status);
  const hasPrescription = !!order.prescriptionStatus && order.prescriptionStatus !== "not_required";
  const customerPhone = order.guestPhone || order.customer?.phone;
  const storePhones =
    order.store.contactPhones && order.store.contactPhones.length > 0
      ? order.store.contactPhones
      : order.store.phone
        ? [{ label: "Phone", phone: order.store.phone }]
        : [];

  return (
    <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-3 lg:px-8">
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
        <div>
          <Link
            href={role === "seller" ? ROUTES.sellerOrders : ROUTES.orders}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            {role === "seller" ? "Back to seller orders" : "Back to my orders"}
          </Link>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <h1 className="break-all text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              {order.orderNumber}
            </h1>
            <OrderStatusBadge status={order.status} storeType={storeType} />
            {order.channel === "pos" && <Badge variant="secondary">In-store POS</Badge>}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Placed on {new Date(order.placedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
          </p>
        </div>

        {hasPrescription && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Prescription</CardTitle>
            </CardHeader>
            <CardContent>
              <PrescriptionPanel order={order} canReview={role === "seller" || role === "admin"} />
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Items ({order.items.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <OrderItemsTable items={order.items} />
            <div className="mt-4 ml-auto flex w-full max-w-xs flex-col gap-1 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="text-foreground">&#8377;{order.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Delivery fee</span>
                <span className="text-foreground">&#8377;{order.deliveryFee.toFixed(2)}</span>
              </div>
              {order.tax > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Tax</span>
                  <span className="text-foreground">&#8377;{order.tax.toFixed(2)}</span>
                </div>
              )}
              {order.discount > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Discount</span>
                  <span className="text-foreground">-&#8377;{order.discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-foreground">
                <span>Total</span>
                <span>&#8377;{order.total.toFixed(2)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Order timeline</CardTitle>
          </CardHeader>
          <CardContent>
            {timelineQuery.isLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : (
              <OrderTimeline history={timelineQuery.data ?? []} storeType={storeType} />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        {isSellerOrAdmin && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Manage order</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <OrderStatusControl order={order} variant="detail" />
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {order.channel === "pos"
                ? "In-store sale details"
                : storeType === "service"
                  ? "Service booking details"
                  : order.fulfillmentType === "delivery"
                    ? "Delivery details"
                    : "Pickup details"}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            <Link
              href={ROUTES.storeDetail(order.store.slug || order.store.id)}
              className="font-medium text-foreground hover:underline"
            >
              {order.store.name}
            </Link>
            <p className="break-words text-muted-foreground">
              {order.store.addressLine}, {order.store.city}, {order.store.state}{" "}
              {order.store.pincode}
            </p>
            {(order.gstNumberSnapshot || order.store.gstNumber) && (
              <p className="text-xs text-muted-foreground">
                GSTIN: {order.gstNumberSnapshot || order.store.gstNumber}
              </p>
            )}
            {storePhones.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1.5">
                {storePhones.map((cp, idx) => (
                  <a
                    key={`${cp.phone}-${idx}`}
                    href={`tel:${cp.phone}`}
                    className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <Phone className="size-3" />
                    {storePhones.length > 1 || cp.label.toLowerCase() !== "primary"
                      ? `${cp.label}: ${cp.phone}`
                      : cp.phone}
                  </a>
                ))}
              </div>
            )}
            {(order.guestName || order.guestPhone || order.customer) && (
              <div className="mt-2 border-t border-border/60 pt-2">
                <p className="font-medium text-foreground">Customer</p>
                <p className="break-words text-muted-foreground">
                  {order.customer?.fullName ?? order.guestName ?? "Walk-in customer"}
                </p>
                {customerPhone && (
                  <a
                    href={`tel:${customerPhone}`}
                    className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <Phone className="size-3" />
                    {customerPhone}
                  </a>
                )}
              </div>
            )}
            {order.fulfillmentType === "delivery" && order.deliveryAddress && (
              <>
                <p className="mt-2 font-medium text-foreground">Deliver to</p>
                <p className="break-words text-muted-foreground">
                  {order.deliveryAddress.line1}
                  {order.deliveryAddress.line2 ? `, ${order.deliveryAddress.line2}` : ""},{" "}
                  {order.deliveryAddress.city}, {order.deliveryAddress.state}{" "}
                  {order.deliveryAddress.pincode}
                </p>
              </>
            )}
            {order.scheduledDate && (
              <div className="mt-2 rounded-md bg-muted/40 p-2.5">
                <p className="font-medium text-foreground">Scheduled appointment</p>
                <p className="text-xs text-muted-foreground">
                  {order.scheduledDate}
                  {order.timeSlot ? ` · ${order.timeSlot}` : ""}
                </p>
              </div>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              Payment:{" "}
              {PAYMENT_METHOD_LABEL[order.paymentMethod] ?? order.paymentMethod}{" "}
              &middot; <span className="capitalize">{order.paymentStatus}</span>
            </p>
            {order.customerNote && (
              <p className="mt-2 break-words text-xs text-muted-foreground">Note: {order.customerNote}</p>
            )}
          </CardContent>
        </Card>

        <Button
          variant="outline"
          size="lg"
          className="h-10 gap-2"
          disabled={downloadInvoice.isPending}
          onClick={() => downloadInvoice.mutate({ id: order.id, orderNumber: order.orderNumber })}
        >
          <Download className="size-4" /> Download invoice
        </Button>

        {!isSellerOrAdmin && canCancel && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="lg" className="h-10 gap-2 text-destructive hover:text-destructive">
                <XCircle className="size-4" /> Cancel order
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Cancel this order?</AlertDialogTitle>
                <AlertDialogDescription>
                  This cannot be undone. Any reserved stock will be released back to the seller.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep order</AlertDialogCancel>
                <AlertDialogAction onClick={() => cancelOrder.cancel(order.id)}>
                  Yes, cancel it
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </div>
  );
}
