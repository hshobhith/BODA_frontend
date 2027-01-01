"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, FileText, PackageSearch } from "lucide-react";

import { PaginationControls } from "@/components/shared/pagination-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ROUTES } from "@/constants/routes";
import { OrderStatusBadge } from "@/features/orders/components/order-status-badge";
import { PrescriptionPanel } from "@/features/orders/components/prescription-panel";
import { useDownloadInvoice, useUpdateOrderStatus } from "@/features/orders/hooks";
import { orderStatusLabel, type Order, type OrderStatus } from "@/types/order";
import { useSellerOrders } from "../hooks";

/**
 * Valid forward transitions from a given status, trimmed to what makes sense
 * to surface as a one-tap action here (mirrors the backend's
 * `ORDER_STATUS_FLOW`, without trying to fully replicate its validation —
 * the server has the final say if an unexpected transition is attempted).
 */
function nextStatusOptions(order: Order): OrderStatus[] {
  const isRestaurantOrService =
    order.store?.storeType === "restaurant" || order.store?.storeType === "service";
  switch (order.status) {
    case "new":
      return ["processing", "cancelled"];
    case "processing":
      return ["packed", "cancelled"];
    case "packed":
      if (order.fulfillmentType === "pickup") return ["delivered"];
      // Food & on-site visits skip courier "shipped".
      return isRestaurantOrService ? ["out_for_delivery"] : ["shipped", "out_for_delivery"];
    case "shipped":
      return ["out_for_delivery", "delivered"];
    case "out_for_delivery":
      return ["delivered"];
    case "delivered":
      return ["returned"];
    case "returned":
      return ["refunded"];
    default:
      return [];
  }
}

function PrescriptionReviewDialog({ order }: { order: Order }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="h-9 gap-1.5 md:h-7">
          <FileText className="size-4" />
          Review prescription
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Prescription for {order.orderNumber}</DialogTitle>
          <DialogDescription>
            {order.items
              .map((item) => `${item.productNameSnapshot} × ${item.quantity}`)
              .join(", ")}
          </DialogDescription>
        </DialogHeader>
        <PrescriptionPanel order={order} canReview onReviewed={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function UpdateStatusControl({ order }: { order: Order }) {
  const updateStatus = useUpdateOrderStatus();
  const options = nextStatusOptions(order);

  // The backend blocks every move but cancelling until the prescription is checked.
  if (order.prescriptionStatus === "pending_review") {
    return <PrescriptionReviewDialog order={order} />;
  }

  if (options.length === 0) {
    return <span className="text-xs text-muted-foreground">No further action</span>;
  }

  return (
    <Select
      disabled={updateStatus.isPending}
      onValueChange={(value) =>
        updateStatus.mutate({ id: order.id, payload: { status: value as OrderStatus } })
      }
    >
      <SelectTrigger className="h-9 w-full md:h-7 md:w-44">
        <SelectValue placeholder="Update status" />
      </SelectTrigger>
      <SelectContent>
        {options.map((status) => (
          <SelectItem key={status} value={status}>
            {orderStatusLabel(status, order.store?.storeType)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface SellerOrderTableProps {
  status?: OrderStatus;
  /** Narrows to one owned store; omitted, orders from every owned store are shown. */
  storeId?: string;
}

/** Orders for the seller's own store(s) — `GET /orders/seller/mine`, with mobile cards + desktop table. */
export function SellerOrderTable({ status, storeId }: SellerOrderTableProps) {
  const [page, setPage] = useState(1);
  // Reset pagination when the status filter changes. Adjusted during render
  // (the React-docs-sanctioned "storing information from props" pattern)
  // rather than in an effect, so the filtered page never flashes stale data.
  const [prevStatus, setPrevStatus] = useState(status);
  if (status !== prevStatus) {
    setPrevStatus(status);
    setPage(1);
  }

  const ordersQuery = useSellerOrders({ status, page, limit: 10, storeId });
  const downloadInvoice = useDownloadInvoice();
  const orders = ordersQuery.data?.data ?? [];
  const meta = ordersQuery.data?.meta;

  if (ordersQuery.isLoading) {
    return (
      <div className="flex flex-col gap-2">
        <Skeleton className="h-20 w-full md:h-12" />
        <Skeleton className="h-20 w-full md:h-12" />
        <Skeleton className="h-20 w-full md:h-12" />
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center text-muted-foreground">
        <PackageSearch className="size-10" />
        <p>No orders found.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Mobile card list */}
      <div className="flex flex-col gap-3 md:hidden">
        {orders.map((order) => {
          const customerName = order.customer?.fullName ?? order.guestName ?? "Walk-in customer";
          const customerPhone = order.guestPhone || order.customer?.phone;
          return (
            <Card key={order.id}>
              <CardContent className="flex flex-col gap-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="break-all font-semibold text-foreground">
                        {order.orderNumber}
                      </span>
                      {order.channel === "pos" && (
                        <Badge variant="secondary" className="text-xs">
                          In-store
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {new Date(order.placedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                      {" · "}
                      {order.items.length} item{order.items.length === 1 ? "" : "s"}
                    </p>
                    {order.scheduledDate && (
                      <p className="mt-0.5 text-xs font-medium text-primary">
                        Slot: {order.scheduledDate}
                        {order.timeSlot ? ` · ${order.timeSlot}` : ""}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-base font-semibold text-foreground">
                      &#8377;{order.total.toFixed(2)}
                    </span>
                    <OrderStatusBadge status={order.status} storeType={order.store?.storeType} />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{customerName}</p>
                    {customerPhone && (
                      <p className="text-xs text-muted-foreground">{customerPhone}</p>
                    )}
                  </div>
                  {order.prescriptionStatus && order.prescriptionStatus !== "not_required" && (
                    <Badge variant="outline" className="text-xs">
                      Rx · {order.prescriptionStatus.replace(/_/g, " ")}
                    </Badge>
                  )}
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <UpdateStatusControl order={order} />
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 gap-1.5"
                      disabled={downloadInvoice.isPending}
                      onClick={() =>
                        downloadInvoice.mutate({ id: order.id, orderNumber: order.orderNumber })
                      }
                    >
                      <Download className="size-4" />
                      Invoice
                    </Button>
                    <Button asChild variant="outline" size="sm" className="h-9">
                      <Link href={ROUTES.orderDetail(order.id)}>View details</Link>
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead className="text-right">Items</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Update</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((order) => {
              const customerPhone = order.guestPhone || order.customer?.phone;
              return (
                <TableRow key={order.id}>
                  <TableCell>
                    <p className="font-medium text-foreground">{order.orderNumber}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(order.placedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                    </p>
                    {order.scheduledDate && (
                      <p className="text-xs font-medium text-primary">
                        {order.scheduledDate}
                        {order.timeSlot ? ` · ${order.timeSlot}` : ""}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">
                    <div className="flex items-center gap-2">
                      <span>{order.customer?.fullName ?? order.guestName ?? "Walk-in customer"}</span>
                      {order.channel === "pos" && (
                        <Badge variant="secondary" className="text-xs">
                          In-store
                        </Badge>
                      )}
                    </div>
                    {customerPhone && (
                      <p className="text-xs text-muted-foreground">{customerPhone}</p>
                    )}
                  </TableCell>
                  <TableCell className="text-right">{order.items.length}</TableCell>
                  <TableCell className="text-right font-medium text-foreground">
                    &#8377;{order.total.toFixed(2)}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col items-start gap-1">
                      <OrderStatusBadge status={order.status} storeType={order.store?.storeType} />
                      {order.prescriptionStatus && order.prescriptionStatus !== "not_required" && (
                        <Badge variant="outline" className="text-xs">
                          Rx · {order.prescriptionStatus.replace(/_/g, " ")}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <UpdateStatusControl order={order} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title="Download invoice PDF"
                        aria-label={`Download invoice for ${order.orderNumber}`}
                        disabled={downloadInvoice.isPending}
                        onClick={() =>
                          downloadInvoice.mutate({ id: order.id, orderNumber: order.orderNumber })
                        }
                      >
                        <Download className="size-4" />
                      </Button>
                      <Link
                        href={ROUTES.orderDetail(order.id)}
                        className="text-sm font-medium text-primary hover:underline"
                      >
                        View
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {meta && meta.totalPages > 1 && (
        <PaginationControls page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />
      )}
    </div>
  );
}
