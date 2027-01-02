"use client";

import { useState } from "react";
import Link from "next/link";
import { BarChart3, Plus, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ROUTES } from "@/constants/routes";
import { RecordOfflineSaleDialog } from "@/features/seller/components/record-offline-sale-dialog";
import { SellerOrderTable } from "@/features/seller/components/seller-order-table";
import { useMyStore, useSelectedStoreId } from "@/features/seller/hooks";
import { useDebounce } from "@/hooks/use-debounce";
import { orderStatusLabel, type OrderChannel, type OrderStatus } from "@/types/order";

const STATUS_TABS: { value: OrderStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "new", label: "New" },
  { value: "processing", label: "Processing" },
  { value: "packed", label: "Packed" },
  { value: "shipped", label: "Shipped" },
  { value: "out_for_delivery", label: "Out for delivery" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "returned", label: "Returned" },
  { value: "refunded", label: "Refunded" },
];

const CHANNEL_FILTERS: { value: OrderChannel | "all"; label: string }[] = [
  { value: "all", label: "All channels" },
  { value: "online", label: "Online" },
  { value: "pos", label: "In-store POS" },
];

export default function SellerOrdersPage() {
  const [status, setStatus] = useState<OrderStatus | "all">("all");
  const [channel, setChannel] = useState<OrderChannel | "all">("all");
  const [search, setSearch] = useState("");
  const [posDialogOpen, setPosDialogOpen] = useState(false);

  const selectedStoreId = useSelectedStoreId();
  const storeQuery = useMyStore(Boolean(selectedStoreId), selectedStoreId);
  const store = storeQuery.data;
  const isService = store?.storeType === "service";
  const debouncedSearch = useDebounce(search, 350);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {isService ? "Bookings & Bills" : "Orders & Bills"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isService
              ? "Manage scheduled appointments, on-site visits, and POS bills."
              : "Track and update online orders and in-store POS bills."}
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button asChild variant="outline" className="flex-1 sm:flex-initial">
            <Link href={ROUTES.sellerAnalytics}>
              <BarChart3 className="size-4" />
              Sales &amp; Billing
            </Link>
          </Button>
          <Button variant="default" className="flex-1 sm:flex-initial" onClick={() => setPosDialogOpen(true)}>
            <Plus className="size-4" />
            New POS bill
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, customer name, or phone..."
            className="pl-9"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {CHANNEL_FILTERS.map((item) => (
            <Button
              key={item.value}
              type="button"
              size="sm"
              variant={channel === item.value ? "default" : "outline"}
              className="shrink-0 rounded-full"
              onClick={() => setChannel(item.value)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </div>

      <Tabs value={status} onValueChange={(value) => setStatus(value as OrderStatus | "all")}>
        <TabsList className="h-auto w-full flex-nowrap justify-start gap-1 overflow-x-auto p-1 md:flex-wrap">
          {STATUS_TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="shrink-0 px-2.5">
              {tab.value === "all" ? tab.label : orderStatusLabel(tab.value, store?.storeType)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <SellerOrderTable
        status={status === "all" ? undefined : status}
        channel={channel === "all" ? undefined : channel}
        search={debouncedSearch}
        storeId={selectedStoreId}
      />

      <RecordOfflineSaleDialog
        storeId={selectedStoreId}
        open={posDialogOpen}
        onOpenChange={setPosDialogOpen}
      />
    </div>
  );
}
