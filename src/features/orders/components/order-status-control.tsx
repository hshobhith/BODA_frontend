"use client";

import { useState } from "react";
import { FileText } from "lucide-react";

import { Button } from "@/components/ui/button";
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
import { PrescriptionPanel } from "@/features/orders/components/prescription-panel";
import { useUpdateOrderStatus } from "@/features/orders/hooks";
import { orderStatusLabel, type Order, type OrderStatus } from "@/types/order";

/**
 * Valid forward transitions from a given status, trimmed to what makes sense
 * to surface as a one-tap action here (mirrors the backend's
 * `ORDER_STATUS_FLOW`, leaving final validation to the server).
 */
export function nextStatusOptions(order: Order): OrderStatus[] {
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

export function PrescriptionReviewDialog({ order }: { order: Order }) {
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

interface OrderStatusControlProps {
  order: Order;
  /** Compact fits table cells; full-width suits mobile cards and order details. */
  variant?: "table" | "detail";
}

export function OrderStatusControl({ order, variant = "table" }: OrderStatusControlProps) {
  const updateStatus = useUpdateOrderStatus();
  const options = nextStatusOptions(order);

  // The backend blocks every move except cancelling until the prescription is checked.
  if (order.prescriptionStatus === "pending_review") {
    return <PrescriptionReviewDialog order={order} />;
  }

  if (options.length === 0) {
    return variant === "detail" ? null : (
      <span className="text-xs text-muted-foreground">No further action</span>
    );
  }

  const primaryNext = options.find((s) => s !== "cancelled");

  if (variant === "detail") {
    return (
      <div className="flex flex-col gap-2">
        {primaryNext && (
          <Button
            type="button"
            size="lg"
            className="h-10 w-full"
            disabled={updateStatus.isPending}
            onClick={() => updateStatus.mutate({ id: order.id, payload: { status: primaryNext } })}
          >
            Mark as {orderStatusLabel(primaryNext, order.store?.storeType)}
          </Button>
        )}
        <Select
          disabled={updateStatus.isPending}
          onValueChange={(value) =>
            updateStatus.mutate({ id: order.id, payload: { status: value as OrderStatus } })
          }
        >
          <SelectTrigger className="h-10 w-full">
            <SelectValue placeholder="Choose another status" />
          </SelectTrigger>
          <SelectContent>
            {options.map((status) => (
              <SelectItem key={status} value={status}>
                {orderStatusLabel(status, order.store?.storeType)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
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
