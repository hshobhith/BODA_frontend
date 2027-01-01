"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  Download,
  IndianRupee,
  PackageSearch,
  Receipt,
  ShoppingBag,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { ORDER_STATUS_META, type SellerMonthlySalesBucket } from "@/types/order";
import { sellerOrdersApi } from "../api";
import { useExpiringProducts, useLowStockProducts, useSellerAnalytics } from "../hooks";

function MonthlySalesChart({
  series,
  selectedMonth,
  onSelectMonth,
}: {
  series: SellerMonthlySalesBucket[];
  selectedMonth: string | null;
  onSelectMonth: (month: string) => void;
}) {
  const max = Math.max(1, ...series.map((m) => m.grossSales));

  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex h-44 min-w-[540px] items-end gap-2">
        {series.map((bucket) => {
          const active = bucket.month === selectedMonth;
          return (
            <button
              key={bucket.month}
              type="button"
              onClick={() => onSelectMonth(bucket.month)}
              className="group flex flex-1 flex-col items-center gap-1 text-left focus:outline-none"
              title={`${bucket.label}: ₹${bucket.grossSales.toFixed(2)} (${bucket.ordersCount} orders)`}
            >
              <div className="flex w-full items-end justify-center" style={{ height: "136px" }}>
                <div
                  className={
                    bucket.grossSales > 0
                      ? active
                        ? "w-full rounded-t-sm bg-primary transition-colors"
                        : "w-full rounded-t-sm bg-primary/65 transition-colors group-hover:bg-primary"
                      : active
                        ? "h-[3px] w-full rounded-t-sm bg-primary"
                        : "h-[2px] w-full rounded-t-sm bg-muted"
                  }
                  style={
                    bucket.grossSales > 0
                      ? { height: `${Math.max(4, (bucket.grossSales / max) * 100)}%` }
                      : undefined
                  }
                />
              </div>
              <span
                className={`whitespace-nowrap text-[10px] ${
                  active ? "font-semibold text-foreground" : "text-muted-foreground"
                }`}
              >
                {bucket.label.split(" ")[0]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="truncate text-xl font-semibold text-foreground">{value}</p>
          {sub && <p className="truncate text-[11px] text-muted-foreground">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

interface AnalyticsOverviewProps {
  storeId: string;
}

export function AnalyticsOverview({ storeId }: AnalyticsOverviewProps) {
  const analyticsQuery = useSellerAnalytics({ storeId, months: 12 });
  const lowStockQuery = useLowStockProducts(storeId);
  const expiringQuery = useExpiringProducts(storeId, 30);

  const analytics = analyticsQuery.data;
  const series = analytics?.monthlySeries ?? [];
  const defaultMonth = series[series.length - 1]?.month ?? null;
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const activeMonthKey = selectedMonth ?? defaultMonth;
  const activeMonth = series.find((m) => m.month === activeMonthKey) ?? series[series.length - 1];

  const [exporting, setExporting] = useState(false);

  async function handleExport() {
    setExporting(true);
    try {
      await sellerOrdersApi.exportCsv({ storeId });
      toast.success("Sales CSV downloaded.");
    } catch {
      toast.error("Could not export sales report.");
    } finally {
      setExporting(false);
    }
  }

  if (analyticsQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-52 w-full" />
      </div>
    );
  }

  const summary = analytics?.summary;
  const lowStockProducts = lowStockQuery.data ?? [];
  const expiringProducts = expiringQuery.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-foreground">Sales &amp; inventory summary</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleExport} disabled={exporting} className="gap-1.5">
            <Download className="size-3.5" />
            Export CSV
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href={ROUTES.sellerAnalytics}>
              Full monthly billing report
              <ArrowUpRight className="size-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={IndianRupee}
          label="Gross sales"
          value={`₹${(summary?.grossRevenue ?? 0).toFixed(2)}`}
          sub={`Paid: ₹${(summary?.paidRevenue ?? 0).toFixed(2)}`}
        />
        <StatCard
          icon={ShoppingBag}
          label="Orders"
          value={String(summary?.totalOrders ?? 0)}
          sub={`Online ₹${(summary?.onlineRevenue ?? 0).toFixed(0)} · POS ₹${(summary?.posRevenue ?? 0).toFixed(0)}`}
        />
        <StatCard
          icon={Receipt}
          label="GST collected"
          value={`₹${(summary?.taxCollected ?? 0).toFixed(2)}`}
          sub={
            summary?.estimatedProfit != null
              ? `Est. margin: ₹${summary.estimatedProfit.toFixed(0)}`
              : `Avg bill: ₹${(summary?.avgOrderValue ?? 0).toFixed(0)}`
          }
        />
        <StatCard
          icon={AlertTriangle}
          label="Inventory alerts"
          value={`${lowStockProducts.length} low / ${expiringProducts.length} expiring`}
          sub="Click below to restock or review"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">Monthly revenue (last 12 months)</CardTitle>
            {activeMonth && (
              <span className="text-xs font-medium text-muted-foreground">
                {activeMonth.label}: ₹{activeMonth.grossSales.toFixed(2)} ({activeMonth.ordersCount}{" "}
                {activeMonth.ordersCount === 1 ? "bill" : "bills"})
              </span>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {series.every((m) => m.grossSales === 0) ? (
              <p className="text-sm text-muted-foreground">No sales recorded yet.</p>
            ) : (
              <>
                <MonthlySalesChart
                  series={series}
                  selectedMonth={activeMonthKey}
                  onSelectMonth={setSelectedMonth}
                />
                {activeMonth && (
                  <div className="grid grid-cols-2 gap-2 rounded-md border border-border bg-muted/30 p-3 text-xs sm:grid-cols-4">
                    <div>
                      <span className="text-muted-foreground">Online</span>
                      <p className="font-semibold text-foreground">₹{activeMonth.onlineRevenue.toFixed(2)}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">In-store POS</span>
                      <p className="font-semibold text-foreground">₹{activeMonth.posRevenue.toFixed(2)}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">GST tax</span>
                      <p className="font-semibold text-foreground">₹{activeMonth.tax.toFixed(2)}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Discounts</span>
                      <p className="font-semibold text-foreground">₹{activeMonth.discount.toFixed(2)}</p>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Orders by status</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {(analytics?.statusBreakdown ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No orders yet.</p>
            ) : (
              (analytics?.statusBreakdown ?? [])
                .slice()
                .sort((a, b) => b.count - a.count)
                .map(({ status, count }) => (
                  <div key={status} className="flex items-center justify-between text-sm">
                    <Badge variant="secondary" className={ORDER_STATUS_META[status]?.className}>
                      {ORDER_STATUS_META[status]?.label ?? status}
                    </Badge>
                    <span className="font-medium text-foreground">{count}</span>
                  </div>
                ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="size-4 text-amber-500" />
              Low stock
            </CardTitle>
          </CardHeader>
          <CardContent>
            {lowStockQuery.isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : lowStockProducts.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <PackageSearch className="size-4" />
                Nothing running low right now.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {lowStockProducts.slice(0, 6).map((product) => (
                  <li key={product.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <Link
                      href={ROUTES.sellerProductEdit(product.id)}
                      className="truncate font-medium text-foreground hover:underline"
                    >
                      {product.name}
                    </Link>
                    <Badge variant="destructive">{product.stockQuantity} left</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarClock className="size-4 text-amber-500" />
              Expiring within 30 days
            </CardTitle>
          </CardHeader>
          <CardContent>
            {expiringQuery.isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : expiringProducts.length === 0 ? (
              <p className="text-sm text-muted-foreground">No items nearing expiry.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {expiringProducts.slice(0, 6).map((product) => {
                  const isPast = product.expiryDate ? product.expiryDate < new Date().toISOString().slice(0, 10) : false;
                  return (
                    <li key={product.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <Link
                        href={ROUTES.sellerProductEdit(product.id)}
                        className="truncate font-medium text-foreground hover:underline"
                      >
                        {product.name}
                      </Link>
                      <Badge variant={isPast ? "destructive" : "secondary"}>
                        {isPast ? `Expired ${product.expiryDate}` : product.expiryDate}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
