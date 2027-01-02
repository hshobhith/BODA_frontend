import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ROUTES } from "@/constants/routes";
import type { Order } from "@/types/order";
import { OrderStatusBadge } from "./order-status-badge";

export function OrderCard({ order, showCustomer = false }: { order: Order; showCustomer?: boolean }) {
  const customerName = order.customer?.fullName ?? order.guestName ?? "Walk-in customer";

  return (
    <Link href={ROUTES.orderDetail(order.id)} className="block">
      <Card className="transition-colors hover:border-primary/50">
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="break-all font-medium text-foreground">{order.orderNumber}</span>
              <OrderStatusBadge status={order.status} storeType={order.store?.storeType} />
              {order.channel === "pos" && (
                <Badge variant="outline" className="text-[11px]">
                  In-store
                </Badge>
              )}
            </div>
            <p className="mt-1 truncate text-sm text-muted-foreground">
              {showCustomer
                ? `${customerName} · `
                : order.store?.name
                  ? `${order.store.name} · `
                  : ""}
              {order.items.length} item
              {order.items.length === 1 ? "" : "s"} &middot;{" "}
              {new Date(order.placedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
            </p>
            {order.scheduledDate && (
              <p className="mt-0.5 text-xs font-medium text-primary">
                Appointment: {order.scheduledDate}
                {order.timeSlot ? ` · ${order.timeSlot}` : ""}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-0.5">
            <span className="font-semibold text-foreground">&#8377;{order.total.toFixed(2)}</span>
            <span className="text-[11px] capitalize text-muted-foreground">{order.paymentStatus}</span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
