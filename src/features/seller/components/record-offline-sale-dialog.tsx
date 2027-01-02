"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, FileDown, Loader2, Plus, Search, Trash2 } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useDownloadInvoice } from "@/features/orders/hooks";
import { normalizeClientPhone } from "@/lib/validators/auth";
import type { Order } from "@/types/order";
import type { Product } from "@/types/product";
import { useCreatePosSale, useSellerProducts } from "../hooks";
import { emptyToUndefined, posSaleSchema, type PosSaleFormValues } from "../schemas";

const OVERALL_STOCK_VALUE = "__overall__";

function emptyItem(): PosSaleFormValues["items"][number] {
  return { productId: "", variantId: undefined, quantity: 1 };
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function computeLineNet(product: Product | undefined, variantId: string | undefined, quantity: number) {
  if (!product || !quantity) return 0;
  const variant = product.variants?.find((v) => v.id === variantId);
  const unitPrice = (product.discountPrice ?? product.price) + (variant?.priceDelta ?? 0);
  return round2(unitPrice * quantity);
}

interface RecordOfflineSaleDialogProps {
  storeId: string | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Records an in-person / counter sale (Cash, UPI, or Card) with optional
 * bill discount, itemized GST calculation, and immediate PDF invoice download.
 */
export function RecordOfflineSaleDialog({ storeId, open, onOpenChange }: RecordOfflineSaleDialogProps) {
  const productsQuery = useSellerProducts(storeId, { status: "active", limit: 100 });
  const products = useMemo(() => productsQuery.data?.data ?? [], [productsQuery.data]);
  const createPosSale = useCreatePosSale(storeId);
  const downloadInvoice = useDownloadInvoice();

  const [itemSearch, setItemSearch] = useState("");
  const [recordedOrder, setRecordedOrder] = useState<Order | null>(null);

  const form = useForm<PosSaleFormValues>({
    resolver: zodResolver(posSaleSchema),
    defaultValues: {
      items: [emptyItem()],
      guestName: "",
      guestPhone: "",
      discount: undefined,
      paymentMethod: "cash",
      applyProductTax: true,
      note: "",
    },
  });

  const { fields, append, remove } = useFieldArray({ control: form.control, name: "items" });
  const items = useWatch({ control: form.control, name: "items" });
  const discount = useWatch({ control: form.control, name: "discount" }) ?? 0;
  const paymentMethod = useWatch({ control: form.control, name: "paymentMethod" });
  const applyProductTax = useWatch({ control: form.control, name: "applyProductTax" });

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setItemSearch("");
      setRecordedOrder(null);
      form.reset({
        items: [emptyItem()],
        guestName: "",
        guestPhone: "",
        discount: undefined,
        paymentMethod: "cash",
        applyProductTax: true,
        note: "",
      });
    }
    onOpenChange(nextOpen);
  }

  const filteredProducts = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.barcode?.toLowerCase().includes(q)
    );
  }, [products, itemSearch]);

  const subtotal = round2(
    (items ?? []).reduce((sum, item) => {
      const product = products.find((p) => p.id === item.productId);
      return sum + computeLineNet(product, item.variantId, item.quantity || 0);
    }, 0)
  );
  const clampedDiscount = Math.min(subtotal, Math.max(0, round2(discount || 0)));
  const discountFactor = subtotal > 0 ? Math.max(0, (subtotal - clampedDiscount) / subtotal) : 1;
  const estimatedTax = applyProductTax
    ? round2(
        (items ?? []).reduce((sum, item) => {
          const product = products.find((p) => p.id === item.productId);
          const net = computeLineNet(product, item.variantId, item.quantity || 0);
          const rate = Number(product?.taxRate ?? 0);
          return sum + round2(net * discountFactor * (rate / 100));
        }, 0)
      )
    : 0;
  const netTotal = round2(Math.max(0, subtotal - clampedDiscount + estimatedTax));

  function onSubmit(values: PosSaleFormValues) {
    createPosSale.mutate(
      {
        items: values.items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
        })),
        guestName: values.guestName?.trim() || undefined,
        guestPhone: values.guestPhone?.trim() ? normalizeClientPhone(values.guestPhone) : undefined,
        discount: values.discount ? round2(values.discount) : undefined,
        paymentMethod: values.paymentMethod,
        applyProductTax: values.applyProductTax,
        note: values.note?.trim() || undefined,
      },
      { onSuccess: (order) => setRecordedOrder(order) }
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Record an offline / POS bill</DialogTitle>
          <DialogDescription>
            Creates a completed in-store bill, updates stock, tracks GST, and generates a PDF invoice.
          </DialogDescription>
        </DialogHeader>

        {recordedOrder ? (
          <div className="flex flex-col gap-4 py-2">
            <div className="flex items-start gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div className="flex flex-col gap-1 text-sm">
                <p className="font-semibold text-foreground">
                  Bill {recordedOrder.orderNumber} recorded — ₹{recordedOrder.total.toFixed(2)}
                </p>
                <p className="text-muted-foreground">
                  Paid via {recordedOrder.paymentMethod.toUpperCase()}
                  {recordedOrder.tax > 0 ? ` (includes ₹${recordedOrder.tax.toFixed(2)} GST)` : ""}.
                </p>
              </div>
            </div>
            <DialogFooter className="gap-2 sm:justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setRecordedOrder(null);
                  form.reset({
                    items: [emptyItem()],
                    guestName: "",
                    guestPhone: "",
                    discount: undefined,
                    paymentMethod: "cash",
                    applyProductTax: true,
                    note: "",
                  });
                }}
              >
                New bill
              </Button>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={downloadInvoice.isPending}
                  onClick={() =>
                    downloadInvoice.mutate({
                      id: recordedOrder.id,
                      orderNumber: recordedOrder.orderNumber,
                    })
                  }
                >
                  <FileDown className="size-4" />
                  Download invoice PDF
                </Button>
                <Button type="button" onClick={() => onOpenChange(false)}>
                  Done
                </Button>
              </div>
            </DialogFooter>
          </div>
        ) : (
          <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <FieldGroup>
              {products.length > 3 && (
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                    placeholder="Filter items by name, SKU, or barcode..."
                    className="pl-9"
                  />
                </div>
              )}

              <div className="flex flex-col gap-3">
                {fields.map((field, index) => {
                  const rowProductId = items?.[index]?.productId;
                  const product = products.find((p) => p.id === rowProductId);
                  const rowOptions =
                    product && !filteredProducts.some((p) => p.id === product.id)
                      ? [product, ...filteredProducts]
                      : filteredProducts;
                  const hasVariants = (product?.variants?.length ?? 0) > 0;

                  return (
                    <div key={field.id} className="flex flex-col gap-2 rounded-lg border border-border p-3">
                      <div className="flex items-start gap-2">
                        <Field className="flex-1" data-invalid={!!form.formState.errors.items?.[index]?.productId}>
                          <FieldLabel>Item</FieldLabel>
                          <Select
                            value={rowProductId || undefined}
                            onValueChange={(value) => {
                              form.setValue(`items.${index}.productId`, value, { shouldValidate: true });
                              form.setValue(`items.${index}.variantId`, undefined);
                            }}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Select an item" />
                            </SelectTrigger>
                            <SelectContent>
                              {rowOptions.map((p) => (
                                <SelectItem key={p.id} value={p.id}>
                                  {p.name} — ₹{(p.discountPrice ?? p.price).toFixed(2)}
                                  {p.trackInventory ? ` (${p.stockQuantity} in stock)` : ""}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FieldError errors={[form.formState.errors.items?.[index]?.productId]} />
                        </Field>
                        {fields.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="mt-6 text-destructive"
                            onClick={() => remove(index)}
                          >
                            <Trash2 className="size-4" />
                            <span className="sr-only">Remove item</span>
                          </Button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {hasVariants && (
                          <Field>
                            <FieldLabel>Variant</FieldLabel>
                            <Select
                              value={items?.[index]?.variantId ?? OVERALL_STOCK_VALUE}
                              onValueChange={(value) =>
                                form.setValue(
                                  `items.${index}.variantId`,
                                  value === OVERALL_STOCK_VALUE ? undefined : value
                                )
                              }
                            >
                              <SelectTrigger className="w-full">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value={OVERALL_STOCK_VALUE}>Base product</SelectItem>
                                {product?.variants?.map((variant) => (
                                  <SelectItem key={variant.id} value={variant.id}>
                                    {variant.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </Field>
                        )}
                        <Field
                          className={hasVariants ? "" : "col-span-2"}
                          data-invalid={!!form.formState.errors.items?.[index]?.quantity}
                        >
                          <FieldLabel>Quantity</FieldLabel>
                          <Input
                            type="number"
                            min={1}
                            {...form.register(`items.${index}.quantity`, { valueAsNumber: true })}
                          />
                          <FieldError errors={[form.formState.errors.items?.[index]?.quantity]} />
                        </Field>
                      </div>
                    </div>
                  );
                })}
              </div>

              <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => append(emptyItem())}>
                <Plus className="size-4" />
                Add another item
              </Button>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="pos-guest-name">Customer name (optional)</FieldLabel>
                  <Input id="pos-guest-name" {...form.register("guestName")} />
                </Field>
                <Field data-invalid={!!form.formState.errors.guestPhone}>
                  <FieldLabel htmlFor="pos-guest-phone">Customer phone (optional)</FieldLabel>
                  <Input id="pos-guest-phone" type="tel" placeholder="+919876543210" {...form.register("guestPhone")} />
                  <FieldError errors={[form.formState.errors.guestPhone]} />
                </Field>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="pos-payment-method">Payment mode</FieldLabel>
                  <Select
                    value={paymentMethod}
                    onValueChange={(value) =>
                      form.setValue("paymentMethod", value as PosSaleFormValues["paymentMethod"], {
                        shouldValidate: true,
                      })
                    }
                  >
                    <SelectTrigger id="pos-payment-method" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="upi">UPI</SelectItem>
                      <SelectItem value="card">Card</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field data-invalid={!!form.formState.errors.discount}>
                  <FieldLabel htmlFor="pos-discount">Bill discount (₹, optional)</FieldLabel>
                  <Input
                    id="pos-discount"
                    type="number"
                    step="any"
                    min={0}
                    {...form.register("discount", { setValueAs: emptyToUndefined })}
                  />
                  <FieldError errors={[form.formState.errors.discount]} />
                </Field>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 sm:items-center">
                <Field orientation="horizontal" className="gap-2.5">
                  <Switch
                    id="pos-apply-tax"
                    checked={applyProductTax}
                    onCheckedChange={(checked) => form.setValue("applyProductTax", checked)}
                  />
                  <FieldLabel htmlFor="pos-apply-tax" className="font-normal">
                    Apply product GST rates
                  </FieldLabel>
                </Field>
                <Field>
                  <FieldLabel htmlFor="pos-note">Bill note (optional)</FieldLabel>
                  <Input id="pos-note" placeholder="e.g. Counter #2" {...form.register("note")} />
                </Field>
              </div>

              <div className="flex flex-col gap-1 rounded-lg bg-muted/50 px-3 py-2.5 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span>₹{subtotal.toFixed(2)}</span>
                </div>
                {clampedDiscount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>Discount</span>
                    <span>-₹{clampedDiscount.toFixed(2)}</span>
                  </div>
                )}
                {estimatedTax > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Estimated GST</span>
                    <span>₹{estimatedTax.toFixed(2)}</span>
                  </div>
                )}
                <div className="mt-1 flex items-center justify-between border-t border-border pt-1.5">
                  <span className="font-medium text-muted-foreground">Total bill</span>
                  <span className="text-lg font-semibold text-foreground">₹{netTotal.toFixed(2)}</span>
                </div>
              </div>
            </FieldGroup>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createPosSale.isPending}>
                {createPosSale.isPending && <Loader2 className="size-4 animate-spin" />}
                Record bill & print invoice
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
