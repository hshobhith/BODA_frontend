"use client";

import { useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";

import { PaginationControls } from "@/components/shared/pagination-controls";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ROUTES } from "@/constants/routes";
import { Badge } from "@/components/ui/badge";
import { OrderStatusBadge } from "@/features/orders/components/order-status-badge";
import { useDownloadInvoice } from "@/features/orders/hooks";
import { useAdminOrders } from "../hooks";
import { ORDER_STATUS_META, type OrderStatus } from "@/types/order";

export function AdminOrderTable() {
  const [status, setStatus] = useState<OrderStatus | "all">("all");
  const [page, setPage] = useState(1);

  const ordersQuery = useAdminOrders({
    status: status === "all" ? undefined : status,
    page,
    limit: 15,
  });
  const downloadInvoice = useDownloadInvoice();

  const orders = ordersQuery.data?.data ?? [];
  const meta = ordersQuery.data?.meta;

  return (
    <div className="flex flex-col gap-4">
      <Select
        value={status}
        onValueChange={(value) => {
          setStatus(value as OrderStatus | "all");
          setPage(1);
        }}
      >
        <SelectTrigger className="w-full sm:w-48">
          <SelectValue placeholder="Filter by status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          {Object.entries(ORDER_STATUS_META).map(([value, meta]) => (
            <SelectItem key={value} value={value}>
              {meta.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {ordersQuery.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          {/* Mobile card list */}
          <div className="flex flex-col gap-3 md:hidden">
            {orders.map((order) => (
              <Card key={order.id}>
                <CardContent className="flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={ROUTES.orderDetail(order.id)}
                        className="break-all font-semibold text-foreground hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {order.store.name} &middot;{" "}
                        {new Date(order.placedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold text-foreground">
                      &#8377;{order.total.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <OrderStatusBadge status={order.status} storeType={order.store?.storeType} />
                      {order.prescriptionStatus === "pending_review" && (
                        <Badge variant="outline" className="text-xs">
                          Rx · awaiting pharmacy
                        </Badge>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5"
                      disabled={downloadInvoice.isPending}
                      onClick={() =>
                        downloadInvoice.mutate({ id: order.id, orderNumber: order.orderNumber })
                      }
                    >
                      <Download className="size-3.5" />
                      Invoice
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
            {orders.length === 0 && (
              <p className="py-10 text-center text-sm text-muted-foreground">No orders found.</p>
            )}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-md border md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order #</TableHead>
                  <TableHead>Store</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Placed</TableHead>
                  <TableHead className="text-right">Invoice</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell>
                      <Link
                        href={ROUTES.orderDetail(order.id)}
                        className="font-medium text-foreground hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{order.store.name}</TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <OrderStatusBadge status={order.status} storeType={order.store?.storeType} />
                        {order.prescriptionStatus === "pending_review" && (
                          <Badge variant="outline" className="text-xs">
                            Rx · awaiting pharmacy
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">&#8377;{order.total.toFixed(2)}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(order.placedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                    </TableCell>
                    <TableCell className="text-right">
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
                    </TableCell>
                  </TableRow>
                ))}
                {orders.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground">
                      No orders found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      {meta && meta.totalPages > 1 && (
        <PaginationControls page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />
      )}
    </div>
  );
}
