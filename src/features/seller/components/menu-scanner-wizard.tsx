"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  CheckSquare,
  ImagePlus,
  Info,
  Loader2,
  Plus,
  Sparkles,
  Square,
  Trash2,
  Upload,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCategoryTree } from "@/features/categories/hooks";
import type { FoodType } from "@/types/product";
import type { Store } from "@/types/store";
import type { CreateProductPayload, ExtractedMenuItem } from "../api";
import { useAiStatus, useBulkCreateProducts, useScanMenu, useUploadImage } from "../hooks";
import { flattenCategories } from "../utils";

interface MenuDraftRow extends ExtractedMenuItem {
  rowKey: string;
  selected: boolean;
  imageUrl?: string;
}

interface MenuScannerWizardProps {
  store: Store;
  onSuccess?: () => void;
}

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILES = 5;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const NO_FOOD_TYPE = "__none__";

function FoodDot({ foodType }: { foodType: FoodType | null }) {
  if (!foodType) return null;
  const color =
    foodType === "veg"
      ? "border-emerald-600 text-emerald-600"
      : foodType === "egg"
        ? "border-amber-600 text-amber-600"
        : "border-red-600 text-red-600";
  const dot =
    foodType === "veg"
      ? "bg-emerald-600"
      : foodType === "egg"
        ? "bg-amber-600"
        : "bg-red-600";
  return (
    <span className={`inline-flex size-4 items-center justify-center rounded-xs border ${color}`}>
      <span className={`size-2 rounded-full ${dot}`} />
    </span>
  );
}

export function MenuScannerWizard({ store, onSuccess }: MenuScannerWizardProps) {
  const { data: categoryTree } = useCategoryTree();
  const categoryOptions = useMemo(() => flattenCategories(categoryTree ?? []), [categoryTree]);
  const aiStatusQuery = useAiStatus();
  const scanMenu = useScanMenu(store.id);
  const bulkCreate = useBulkCreateProducts(store.id);
  const uploadImage = useUploadImage();

  const [files, setFiles] = useState<{ id: string; file: File; previewUrl: string }[]>([]);
  const [instructions, setInstructions] = useState("");
  const [menuSummary, setMenuSummary] = useState<string | null>(null);
  const [rows, setRows] = useState<MenuDraftRow[]>([]);
  const [uploadingRowKey, setUploadingRowKey] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const previewUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    previewUrlsRef.current = files.map((f) => f.previewUrl);
  }, [files]);

  useEffect(() => {
    return () => {
      for (const url of previewUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const defaultCategoryId = useMemo(() => {
    const foodCat = categoryOptions.find((c) => c.label.toLowerCase().includes("restaurant"));
    return foodCat?.id ?? categoryOptions[0]?.id ?? "";
  }, [categoryOptions]);

  function handleSelectFiles(selectedList: FileList | null) {
    if (!selectedList) return;
    const incoming = Array.from(selectedList);
    const valid: { id: string; file: File; previewUrl: string }[] = [];

    for (const file of incoming) {
      if (files.length + valid.length >= MAX_FILES) {
        toast.error(`You can scan up to ${MAX_FILES} menu pages at a time.`);
        break;
      }
      if (!ACCEPTED_TYPES.includes(file.type)) {
        toast.error(`${file.name}: only JPEG, PNG, or WebP images are supported.`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        toast.error(`${file.name}: max file size is 10 MB.`);
        continue;
      }
      valid.push({
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (valid.length > 0) {
      setFiles((prev) => [...prev, ...valid]);
    }
  }

  function removeFile(id: string) {
    setFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  }

  function handleScan() {
    if (files.length === 0) {
      toast.error("Capture or upload at least one menu photo first.");
      return;
    }

    scanMenu.mutate(
      { files: files.map((f) => f.file), instructions },
      {
        onSuccess: (res) => {
          setMenuSummary(res.summary);
          setRows(
            res.items.map((item) => ({
              ...item,
              rowKey: crypto.randomUUID(),
              selected: true,
            }))
          );
          if (res.items.length === 0) {
            toast.error("No menu items could be read from this image. Try a clearer photo.");
          } else {
            toast.success(`Extracted ${res.items.length} menu item${res.items.length === 1 ? "" : "s"}.`);
          }
        },
      }
    );
  }

  function updateRow(rowKey: string, patch: Partial<MenuDraftRow>) {
    setRows((prev) => prev.map((r) => (r.rowKey === rowKey ? { ...r, ...patch } : r)));
  }

  function addBlankRow() {
    setRows((prev) => [
      ...prev,
      {
        rowKey: crypto.randomUUID(),
        selected: true,
        menuSection: "Menu",
        name: "",
        description: null,
        categoryId: defaultCategoryId,
        categorySlug: "restaurants-food",
        categoryName: "Restaurants & Food",
        price: 0,
        foodType: "veg",
        preparationTimeMins: 15,
        variants: [],
        addonGroups: [],
        tags: [],
      },
    ]);
  }

  function addVariantToRow(rowKey: string) {
    setRows((prev) =>
      prev.map((r) =>
        r.rowKey === rowKey
          ? {
              ...r,
              variants: [
                ...r.variants,
                { name: r.variants.length === 0 ? "Half" : "Full", priceDelta: 0, stockQuantity: 0 },
              ],
            }
          : r
      )
    );
  }

  useEffect(() => {
    setFiles([]);
    setInstructions("");
    setMenuSummary(null);
    setRows([]);
  }, [store.id]);

  async function handleRowPhotoUpload(rowKey: string, fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    setUploadingRowKey(rowKey);
    try {
      const { url } = await uploadImage.mutateAsync({ file, folder: "products" });
      updateRow(rowKey, { imageUrl: url });
    } catch {
      // Error toast is handled by useUploadImage
    } finally {
      setUploadingRowKey(null);
    }
  }

  const selectedRows = rows.filter((r) => r.selected);

  function handlePublish() {
    if (selectedRows.length === 0) {
      toast.error("Select at least one menu item to add.");
      return;
    }

    for (const row of selectedRows) {
      if (!row.name.trim()) {
        toast.error("Every selected dish needs a name.");
        return;
      }
      if (!row.categoryId) {
        toast.error(`Select a category for "${row.name}".`);
        return;
      }
      if (!Number.isFinite(row.price) || row.price < 0) {
        toast.error(`Enter a valid non-negative price for "${row.name}".`);
        return;
      }
      if (
        row.preparationTimeMins !== null &&
        (!Number.isInteger(row.preparationTimeMins) || row.preparationTimeMins < 0)
      ) {
        toast.error(`Prep time for "${row.name}" must be a whole number (0 or more).`);
        return;
      }
    }

    const payload: CreateProductPayload[] = selectedRows.map((row) => ({
      name: row.name.trim(),
      description: row.description?.trim() || undefined,
      categoryId: row.categoryId,
      price: Number(row.price),
      stockQuantity: 0,
      trackInventory: store.storeType !== "restaurant",
      isAvailable: true,
      foodType: row.foodType ?? undefined,
      preparationTimeMins: row.preparationTimeMins ?? undefined,
      tags: row.tags.length > 0 ? row.tags : undefined,
      images: row.imageUrl ? [{ url: row.imageUrl, sortOrder: 0 }] : undefined,
      variants:
        row.variants.length > 0
          ? row.variants.map((v) => ({
              name: v.name.trim() || "Regular",
              priceDelta: Number(v.priceDelta) || 0,
              stockQuantity: 0,
            }))
          : undefined,
      addonGroups:
        row.addonGroups.length > 0
          ? row.addonGroups.map((g) => ({
              name: g.name,
              minSelect: g.minSelect,
              maxSelect: g.maxSelect,
              options: g.options.map((o) => ({
                name: o.name,
                price: o.price,
                isAvailable: true,
              })),
            }))
          : undefined,
    }));

    bulkCreate.mutate(payload, { onSuccess });
  }

  return (
    <div className="flex flex-col gap-6">
      {aiStatusQuery.data && !aiStatusQuery.data.configured && (
        <Alert>
          <Info className="size-4" />
          <AlertTitle>OpenAI API key not configured yet</AlertTitle>
          <AlertDescription>
            Set <code>OPENAI_API_KEY</code> in your backend environment to enable automatic AI menu photo reading.
            You can still add and bulk-publish menu items manually below.
          </AlertDescription>
        </Alert>
      )}

      {/* Step 1: Capture / Upload Menu Photos */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <UtensilsCrossed className="size-4" />
            </span>
            <div>
              <CardTitle>1. Snap or upload menu photos</CardTitle>
              <CardDescription>
                Upload up to {MAX_FILES} photos of your printed or digital menu. AI extracts dishes,
                veg/non-veg tags, portion sizes (Half/Full), and prices automatically.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              handleSelectFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              handleSelectFiles(e.target.files);
              e.target.value = "";
            }}
          />

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={files.length >= MAX_FILES}
              onClick={() => cameraInputRef.current?.click()}
            >
              <Camera className="size-4" />
              Take menu photo
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={files.length >= MAX_FILES}
              onClick={() => galleryInputRef.current?.click()}
            >
              <Upload className="size-4" />
              Upload menu pages ({files.length}/{MAX_FILES})
            </Button>
          </div>

          {files.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {files.map((item, idx) => (
                <div
                  key={item.id}
                  className="group relative aspect-[3/4] overflow-hidden rounded-lg border border-border bg-muted"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.previewUrl}
                    alt={`Menu page ${idx + 1}`}
                    className="size-full object-cover"
                  />
                  <Badge className="absolute top-1.5 left-1.5 text-[10px]" variant="secondary">
                    Page {idx + 1}
                  </Badge>
                  <Button
                    type="button"
                    size="icon"
                    variant="destructive"
                    className="absolute top-1.5 right-1.5 size-6"
                    onClick={() => removeFile(item.id)}
                  >
                    <Trash2 className="size-3" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          <Textarea
            rows={2}
            maxLength={500}
            placeholder="Optional instructions for AI (e.g. 'All prices are in INR, mark paneer items as Veg, ignore drinks section')"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
          />

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              disabled={files.length === 0 || scanMenu.isPending}
              onClick={handleScan}
            >
              {scanMenu.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              {scanMenu.isPending ? "Reading menu with AI..." : "Analyze menu with AI"}
            </Button>
            {rows.length === 0 && (
              <Button type="button" variant="ghost" onClick={addBlankRow}>
                <Plus className="size-4" />
                Add row manually
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Step 2: Review & Edit Extracted Menu */}
      {rows.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>2. Review & customize menu ({selectedRows.length} selected)</CardTitle>
                <CardDescription>
                  {menuSummary || "Adjust names, veg/non-veg markers, prices, or portion variants before publishing."}
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setRows((prev) => prev.map((r) => ({ ...r, selected: true })))}
                >
                  <CheckSquare className="size-4" />
                  Select all
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setRows((prev) => prev.map((r) => ({ ...r, selected: false })))}
                >
                  <Square className="size-4" />
                  Clear
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={addBlankRow}>
                  <Plus className="size-4" />
                  Add dish
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="flex flex-col gap-3">
            {rows.map((row) => (
              <div
                key={row.rowKey}
                className={`flex flex-col gap-3 rounded-lg border p-3 transition-colors ${
                  row.selected ? "border-border bg-card" : "border-border/50 bg-muted/30 opacity-65"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={row.selected}
                      onCheckedChange={(checked) => updateRow(row.rowKey, { selected: Boolean(checked) })}
                    />
                    <Badge variant="secondary">{row.menuSection || "Menu"}</Badge>
                    <FoodDot foodType={row.foodType} />
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-input px-2.5 py-1 text-xs font-medium hover:bg-accent">
                      {uploadingRowKey === row.rowKey ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="size-3.5" />
                      )}
                      {row.imageUrl ? "Change photo" : "Add photo"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          void handleRowPhotoUpload(row.rowKey, e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-7 text-destructive"
                      onClick={() => setRows((prev) => prev.filter((r) => r.rowKey !== row.rowKey))}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-12">
                  {row.imageUrl && (
                    <div className="md:col-span-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={row.imageUrl}
                        alt={row.name}
                        className="size-14 rounded-md border border-border object-cover"
                      />
                    </div>
                  )}

                  <div className={row.imageUrl ? "md:col-span-3" : "md:col-span-4"}>
                    <Input
                      placeholder="Dish name"
                      value={row.name}
                      onChange={(e) => updateRow(row.rowKey, { name: e.target.value })}
                    />
                  </div>

                  <div className="md:col-span-3">
                    <Select
                      value={row.categoryId}
                      onValueChange={(val) => updateRow(row.rowKey, { categoryId: val })}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categoryOptions.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="md:col-span-2">
                    <Select
                      value={row.foodType ?? NO_FOOD_TYPE}
                      onValueChange={(val) =>
                        updateRow(row.rowKey, {
                          foodType: val === NO_FOOD_TYPE ? null : (val as FoodType),
                        })
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Diet" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="veg">Veg</SelectItem>
                        <SelectItem value="non_veg">Non-veg</SelectItem>
                        <SelectItem value="egg">Egg</SelectItem>
                        <SelectItem value={NO_FOOD_TYPE}>Unspecified</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="md:col-span-2">
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="Price ₹"
                      value={row.price}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        updateRow(row.rowKey, { price: Number.isFinite(val) && val >= 0 ? val : 0 });
                      }}
                    />
                  </div>

                  <div className="md:col-span-1">
                    <Input
                      type="number"
                      min={0}
                      step="1"
                      placeholder="Mins"
                      title="Prep time (minutes)"
                      value={row.preparationTimeMins ?? ""}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === "") {
                          updateRow(row.rowKey, { preparationTimeMins: null });
                          return;
                        }
                        const n = Math.max(0, Math.round(Number(raw)));
                        updateRow(row.rowKey, {
                          preparationTimeMins: Number.isFinite(n) ? n : null,
                        });
                      }}
                    />
                  </div>
                </div>

                <Input
                  placeholder="Short description (optional)"
                  value={row.description ?? ""}
                  onChange={(e) => updateRow(row.rowKey, { description: e.target.value || null })}
                />

                {/* Portion variants (e.g. Half / Full) */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-medium text-muted-foreground">Portions / Variants:</span>
                  {row.variants.map((variant, vIdx) => (
                    <div
                      key={vIdx}
                      className="flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-1"
                    >
                      <Input
                        className="h-6 w-20 px-1.5 text-xs"
                        value={variant.name}
                        onChange={(e) => {
                          const next = [...row.variants];
                          next[vIdx] = { ...next[vIdx], name: e.target.value };
                          updateRow(row.rowKey, { variants: next });
                        }}
                      />
                      <span>+₹</span>
                      <Input
                        type="number"
                        className="h-6 w-16 px-1.5 text-xs"
                        value={variant.priceDelta}
                        onChange={(e) => {
                          const next = [...row.variants];
                          next[vIdx] = { ...next[vIdx], priceDelta: Number(e.target.value) || 0 };
                          updateRow(row.rowKey, { variants: next });
                        }}
                      />
                      <button
                        type="button"
                        className="ml-1 text-destructive hover:underline"
                        onClick={() =>
                          updateRow(row.rowKey, {
                            variants: row.variants.filter((_, i) => i !== vIdx),
                          })
                        }
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-xs"
                    onClick={() => addVariantToRow(row.rowKey)}
                  >
                    <Plus className="size-3" />
                    Add portion
                  </Button>
                </div>
              </div>
            ))}

            <div className="sticky bottom-20 mt-2 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background/95 p-3 shadow-md backdrop-blur lg:bottom-3">
              <span className="text-sm font-medium text-foreground">
                Ready to publish {selectedRows.length} of {rows.length} menu item(s)
              </span>
              <Button
                type="button"
                disabled={selectedRows.length === 0 || bulkCreate.isPending}
                onClick={handlePublish}
              >
                {bulkCreate.isPending && <Loader2 className="size-4 animate-spin" />}
                Publish {selectedRows.length} item{selectedRows.length === 1 ? "" : "s"} to store
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
