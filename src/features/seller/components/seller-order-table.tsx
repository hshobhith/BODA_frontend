"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, PackageSearch, Phone } from "lucide-react";

import { PaginationControls } from "@/components/shared/pagination-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { OrderStatusControl } from "@/features/orders/components/order-status-control";
import { useDownloadInvoice } from "@/features/orders/hooks";
import {
  PAYMENT_METHOD_LABEL,
  type OrderChannel,
  type OrderStatus,
} from "@/types/order";
import { useSellerOrders } from "../hooks";

interface SellerOrderTableProps {
  status?: OrderStatus;
  channel?: OrderChannel;
  search?: string;
  /** Narrows to one owned store; omitted, orders from every owned store are shown. */
  storeId?: string;
}

/** Orders for the seller's own store(s) — `GET /orders/seller/mine`, with mobile cards + desktop table. */
export function SellerOrderTable({ status, channel, search, storeId }: SellerOrderTableProps) {
  const [page, setPage] = useState(1);
  // Reset pagination when filters change. Adjusted during render
  // (the React-docs-sanctioned "storing information from props" pattern)
  // rather than in an effect, so the filtered page never flashes stale data.
  const filterKey = `${status ?? ""}|${channel ?? ""}|${search ?? ""}|${storeId ?? ""}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  const ordersQuery = useSellerOrders({
    status,
    channel,
    search: search?.trim() || undefined,
    page,
    limit: 10,
    storeId,
  });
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
                    <p className="text-xs text-muted-foreground">
                      {PAYMENT_METHOD_LABEL[order.paymentMethod] ?? order.paymentMethod} ·{" "}
                      <span className="capitalize">{order.paymentStatus}</span>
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
                  {order.prescriptionStatus && order.prescriptionStatus !== "not_required" && (
                    <Badge variant="outline" className="text-xs">
                      Rx · {order.prescriptionStatus.replace(/_/g, " ")}
                    </Badge>
                  )}
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <OrderStatusControl order={order} />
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
                      <a
                        href={`tel:${customerPhone}`}
                        className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
                      >
                        <Phone className="size-3" />
                        {customerPhone}
                      </a>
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
                    <OrderStatusControl order={order} />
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
