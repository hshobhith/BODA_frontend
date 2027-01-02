"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { toast } from "sonner";

import { PaginationControls } from "@/components/shared/pagination-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ROUTES } from "@/constants/routes";
import { sellerOrdersApi } from "@/features/seller/api";
import { RecordOfflineSaleDialog } from "@/features/seller/components/record-offline-sale-dialog";
import { SellerOrderTable } from "@/features/seller/components/seller-order-table";
import {
  useExpiringProducts,
  useLowStockProducts,
  useMyStore,
  useSelectedStoreId,
  useSellerAnalytics,
  useStoreInventoryHistory,
} from "@/features/seller/hooks";
import { PAYMENT_METHOD_LABEL } from "@/types/order";

function formatIstDate(date: Date): string {
  return date.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function getMonthPresetRange(preset: "this_month" | "last_month" | "last_3_months"): {
  from: string;
  to: string;
} {
  const istNow = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const y = istNow.getFullYear();
  const m = istNow.getMonth();
  if (preset === "this_month") {
    return {
      from: formatIstDate(new Date(y, m, 1)),
      to: formatIstDate(istNow),
    };
  }
  if (preset === "last_month") {
    const start = new Date(y, m - 1, 1);
    const end = new Date(y, m, 0);
    return { from: formatIstDate(start), to: formatIstDate(end) };
  }
  const start = new Date(y, m - 2, 1);
  return { from: formatIstDate(start), to: formatIstDate(istNow) };
}

export default function SellerAnalyticsPage() {
  const selectedStoreId = useSelectedStoreId();
  const storeQuery = useMyStore(Boolean(selectedStoreId), selectedStoreId);
  const store = storeQuery.data;

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [months, setMonths] = useState(12);
  const [posOpen, setPosOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerReason, setLedgerReason] = useState("all");
  const [expiryDays, setExpiryDays] = useState(30);

  const analyticsQuery = useSellerAnalytics({
    storeId: selectedStoreId,
    months,
    from: from || undefined,
    to: to || undefined,
  });
  const ledgerQuery = useStoreInventoryHistory(store?.id, {
    page: ledgerPage,
    limit: 20,
    reason: ledgerReason === "all" ? undefined : ledgerReason,
  });
  const lowStockQuery = useLowStockProducts(store?.id);
  const expiringQuery = useExpiringProducts(store?.id, expiryDays);

  async function handleExport() {
    setExporting(true);
    try {
      await sellerOrdersApi.exportCsv({
        storeId: selectedStoreId,
        from: from || undefined,
        to: to || undefined,
      });
      toast.success("CSV report downloaded.");
    } catch {
      toast.error("Could not download CSV report.");
    } finally {
      setExporting(false);
    }
  }

  if (!store) {
    return <Skeleton className="h-96 w-full" />;
  }

  const analytics = analyticsQuery.data;
  const summary = analytics?.summary;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Sales, Billing &amp; Inventory
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monthly sales reports, GST billing breakdown, POS receipts, and inventory ledger for {store.name}.
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button className="flex-1 sm:flex-initial" onClick={() => setPosOpen(true)}>
            <Plus className="size-4" />
            New POS bill
          </Button>
          <Button variant="outline" className="flex-1 sm:flex-initial" onClick={handleExport} disabled={exporting}>
            <Download className="size-4" />
            Export CSV
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3">
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            <Button
              type="button"
              size="sm"
              variant={!from && !to ? "default" : "outline"}
              className="shrink-0 rounded-full"
              onClick={() => {
                setFrom("");
                setTo("");
              }}
            >
              All time
            </Button>
            {(
              [
                { id: "this_month", label: "This month" },
                { id: "last_month", label: "Last month" },
                { id: "last_3_months", label: "Last 3 months" },
              ] as const
            ).map((preset) => {
              const r = getMonthPresetRange(preset.id);
              const active = from === r.from && to === r.to;
              return (
                <Button
                  key={preset.id}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  className="shrink-0 rounded-full"
                  onClick={() => {
                    setFrom(r.from);
                    setTo(r.to);
                  }}
                >
                  {preset.label}
                </Button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end">
            <div className="flex flex-col gap-1">
              <label htmlFor="analytics-from" className="text-xs text-muted-foreground">
                From date
              </label>
              <Input
                id="analytics-from"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="w-full sm:w-40"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="analytics-to" className="text-xs text-muted-foreground">
                To date
              </label>
              <Input
                id="analytics-to"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="w-full sm:w-40"
              />
            </div>
            <div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
              <span className="text-xs text-muted-foreground">Monthly window</span>
              <Select value={String(months)} onValueChange={(v) => setMonths(Number(v))}>
                <SelectTrigger className="w-full sm:w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="6">Last 6 months</SelectItem>
                  <SelectItem value="12">Last 12 months</SelectItem>
                  <SelectItem value="24">Last 24 months</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {analyticsQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">Gross sales</span>
              <span className="text-2xl font-bold">₹{(summary?.grossRevenue ?? 0).toFixed(2)}</span>
              <span className="text-xs text-muted-foreground">
                Paid: ₹{(summary?.paidRevenue ?? 0).toFixed(2)}
              </span>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">Online vs In-store POS</span>
              <span className="text-2xl font-bold">{summary?.totalOrders ?? 0} bills</span>
              <span className="text-xs text-muted-foreground">
                Online ₹{(summary?.onlineRevenue ?? 0).toFixed(0)} · POS ₹{(summary?.posRevenue ?? 0).toFixed(0)}
              </span>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">GST collected &amp; discounts</span>
              <span className="text-2xl font-bold">₹{(summary?.taxCollected ?? 0).toFixed(2)}</span>
              <span className="text-xs text-muted-foreground">
                Discounts: ₹{(summary?.totalDiscount ?? 0).toFixed(2)}
              </span>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">
                {summary?.estimatedProfit != null ? "Estimated margin" : "Average bill"}
              </span>
              <span className="text-2xl font-bold">
                ₹
                {(summary?.estimatedProfit != null
                  ? summary.estimatedProfit
                  : (summary?.avgOrderValue ?? 0)
                ).toFixed(2)}
              </span>
              <span className="text-xs text-muted-foreground">
                {summary?.estimatedCost != null
                  ? `Cost: ₹${summary.estimatedCost.toFixed(2)}`
                  : `${summary?.cancelledOrders ?? 0} cancelled`}
              </span>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="monthly" className="w-full">
        <TabsList className="h-auto w-full flex-nowrap justify-start gap-1 overflow-x-auto p-1 md:flex-wrap">
          <TabsTrigger value="monthly" className="shrink-0 px-3">Monthly Breakdown</TabsTrigger>
          <TabsTrigger value="products" className="shrink-0 px-3">Top Items &amp; Payment Modes</TabsTrigger>
          <TabsTrigger value="inventory" className="shrink-0 px-3">Inventory Ledger</TabsTrigger>
          <TabsTrigger value="alerts" className="shrink-0 px-3">Low Stock &amp; Expiry</TabsTrigger>
          <TabsTrigger value="bills" className="shrink-0 px-3">All Bills</TabsTrigger>
        </TabsList>

        <TabsContent value="monthly" className="pt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Month-by-month sales</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {/* Mobile compact cards */}
              <div className="flex flex-col gap-2.5 md:hidden">
                {(analytics?.monthlySeries ?? []).slice().reverse().map((row) => (
                  <div key={row.month} className="rounded-lg border border-border p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{row.label}</span>
                      <span className="font-semibold text-foreground">₹{row.grossSales.toFixed(2)}</span>
                    </div>
                    <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>Bills: {row.ordersCount}</span>
                      <span className="text-right">Paid: ₹{row.paidRevenue.toFixed(2)}</span>
                      <span>Online: ₹{row.onlineRevenue.toFixed(0)}</span>
                      <span className="text-right">POS: ₹{row.posRevenue.toFixed(0)}</span>
                      <span>GST: ₹{row.tax.toFixed(2)}</span>
                      <span className="text-right">Discount: ₹{row.discount.toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Month</TableHead>
                      <TableHead className="text-right">Bills</TableHead>
                      <TableHead className="text-right">Online</TableHead>
                      <TableHead className="text-right">POS</TableHead>
                      <TableHead className="text-right">GST</TableHead>
                      <TableHead className="text-right">Discount</TableHead>
                      <TableHead className="text-right">Gross Sales</TableHead>
                      <TableHead className="text-right">Paid</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(analytics?.monthlySeries ?? []).slice().reverse().map((row) => (
                      <TableRow key={row.month}>
                        <TableCell className="font-medium">{row.label}</TableCell>
                        <TableCell className="text-right">{row.ordersCount}</TableCell>
                        <TableCell className="text-right">₹{row.onlineRevenue.toFixed(2)}</TableCell>
                        <TableCell className="text-right">₹{row.posRevenue.toFixed(2)}</TableCell>
                        <TableCell className="text-right">₹{row.tax.toFixed(2)}</TableCell>
                        <TableCell className="text-right">₹{row.discount.toFixed(2)}</TableCell>
                        <TableCell className="text-right font-semibold">₹{row.grossSales.toFixed(2)}</TableCell>
                        <TableCell className="text-right">₹{row.paidRevenue.toFixed(2)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="products" className="grid gap-4 pt-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Top selling items</CardTitle>
            </CardHeader>
            <CardContent>
              {(analytics?.topProducts ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">No sales in this range.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(analytics?.topProducts ?? []).map((item) => (
                      <TableRow key={item.productId}>
                        <TableCell className="font-medium">
                          <Link href={ROUTES.sellerProductEdit(item.productId)} className="hover:underline">
                            {item.name}
                          </Link>
                        </TableCell>
                        <TableCell className="text-right">{item.unitsSold}</TableCell>
                        <TableCell className="text-right">₹{item.revenue.toFixed(2)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payment methods</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {(analytics?.paymentMethodBreakdown ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
              ) : (
                (analytics?.paymentMethodBreakdown ?? []).map((pm) => (
                  <div key={pm.method} className="flex items-center justify-between text-sm">
                    <span className="font-medium">
                      {PAYMENT_METHOD_LABEL[pm.method] ?? pm.method} ({pm.count})
                    </span>
                    <span className="font-semibold">₹{pm.revenue.toFixed(2)}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inventory" className="pt-4">
          <Card>
            <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-2">
              <CardTitle className="text-base">Store inventory movements</CardTitle>
              <Select
                value={ledgerReason}
                onValueChange={(value) => {
                  setLedgerReason(value);
                  setLedgerPage(1);
                }}
              >
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All movements</SelectItem>
                  <SelectItem value="pos_sale">In-store POS sale</SelectItem>
                  <SelectItem value="order_placed">Online order</SelectItem>
                  <SelectItem value="order_cancelled">Order cancelled</SelectItem>
                  <SelectItem value="order_returned">Order returned</SelectItem>
                  <SelectItem value="manual_restock">Manual restock</SelectItem>
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {ledgerQuery.isLoading ? (
                <Skeleton className="h-40 w-full" />
              ) : !ledgerQuery.data || ledgerQuery.data.data.length === 0 ? (
                <p className="text-sm text-muted-foreground">No inventory movements found.</p>
              ) : (
                <>
                  {/* Mobile cards */}
                  <div className="flex flex-col gap-2.5 md:hidden">
                    {ledgerQuery.data.data.map((entry) => (
                      <div key={entry.id} className="rounded-lg border border-border p-3 text-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">
                              {entry.product?.name ?? entry.productId}
                              {entry.variant?.name ? ` (${entry.variant.name})` : ""}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {new Date(entry.createdAt).toLocaleString()}
                            </p>
                          </div>
                          <span
                            className={
                              entry.changeQty > 0
                                ? "shrink-0 font-semibold text-emerald-600 dark:text-emerald-400"
                                : "shrink-0 font-semibold text-destructive"
                            }
                          >
                            {entry.changeQty > 0 ? `+${entry.changeQty}` : entry.changeQty}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <Badge variant="outline">{entry.reason.replace(/_/g, " ")}</Badge>
                          <span className="text-muted-foreground">
                            Stock: {entry.previousQty} → <strong className="text-foreground">{entry.newQty}</strong>
                          </span>
                        </div>
                        {entry.note && (
                          <p className="mt-1.5 text-xs text-muted-foreground">{entry.note}</p>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Desktop table */}
                  <div className="hidden overflow-x-auto md:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Item</TableHead>
                          <TableHead>Reason</TableHead>
                          <TableHead className="text-right">Change</TableHead>
                          <TableHead className="text-right">Stock</TableHead>
                          <TableHead>Note</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {ledgerQuery.data.data.map((entry) => (
                          <TableRow key={entry.id}>
                            <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                              {new Date(entry.createdAt).toLocaleString()}
                            </TableCell>
                            <TableCell className="font-medium">
                              {entry.product?.name ?? entry.productId}
                              {entry.variant?.name ? ` (${entry.variant.name})` : ""}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{entry.reason.replace(/_/g, " ")}</Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <span
                                className={
                                  entry.changeQty > 0
                                    ? "font-semibold text-emerald-600 dark:text-emerald-400"
                                    : "font-semibold text-destructive"
                                }
                              >
                                {entry.changeQty > 0 ? `+${entry.changeQty}` : entry.changeQty}
                              </span>
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-right text-xs text-muted-foreground">
                              {entry.previousQty} → <strong className="text-foreground">{entry.newQty}</strong>
                            </TableCell>
                            <TableCell className="max-w-48 truncate text-xs text-muted-foreground">
                              {entry.note || "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  <PaginationControls
                    page={ledgerPage}
                    totalPages={ledgerQuery.data.meta.totalPages}
                    onPageChange={setLedgerPage}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="alerts" className="grid gap-4 pt-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Low stock items</CardTitle>
            </CardHeader>
            <CardContent>
              {(lowStockQuery.data ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">No low-stock items right now.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {(lowStockQuery.data ?? []).map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                      <Link href={ROUTES.sellerProductEdit(p.id)} className="font-medium hover:underline">
                        {p.name}
                      </Link>
                      <Badge variant="destructive">{p.stockQuantity} left</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-base">Expiring products</CardTitle>
              <Select value={String(expiryDays)} onValueChange={(v) => setExpiryDays(Number(v))}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">Next 7 days</SelectItem>
                  <SelectItem value="30">Next 30 days</SelectItem>
                  <SelectItem value="90">Next 90 days</SelectItem>
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent>
              {(expiringQuery.data ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">No expiring items within {expiryDays} days.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {(expiringQuery.data ?? []).map((p) => {
                    const past = p.expiryDate ? p.expiryDate < new Date().toISOString().slice(0, 10) : false;
                    return (
                      <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                        <Link href={ROUTES.sellerProductEdit(p.id)} className="font-medium hover:underline">
                          {p.name}
                        </Link>
                        <Badge variant={past ? "destructive" : "secondary"}>
                          {past ? `Expired ${p.expiryDate}` : p.expiryDate}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bills" className="pt-4">
          <SellerOrderTable storeId={selectedStoreId} />
        </TabsContent>
      </Tabs>

      <RecordOfflineSaleDialog storeId={selectedStoreId} open={posOpen} onOpenChange={setPosOpen} />
    </div>
  );
}
