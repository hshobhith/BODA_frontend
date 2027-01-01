"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  Camera,
  CheckCircle2,
  Crop,
  ImagePlus,
  Info,
  Loader2,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useCategoryTree } from "@/features/categories/hooks";
import type { FoodType } from "@/types/product";
import type { Store } from "@/types/store";
import {
  type CatalogChatMessageInput,
  type CreateProductPayload,
  type SuggestedCatalogProduct,
} from "../api";
import { cropImageToFile } from "../crop-image";
import { useAiCatalogChat, useAiStatus, useBulkCreateProducts, useUploadImage } from "../hooks";
import { flattenCategories } from "../utils";
import { MenuScannerWizard } from "./menu-scanner-wizard";

interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  imagePreviews?: string[];
}

interface DraftProductCard extends SuggestedCatalogProduct {
  draftKey: string;
  selected: boolean;
  croppedFile: File | null;
  croppedPreviewUrl: string | null;
  useCropped: boolean;
}

interface AiCatalogCopilotProps {
  store: Store;
  triggerLabel?: string;
  triggerVariant?: "default" | "outline" | "secondary";
}

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILES = 5;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const NO_FOOD_TYPE = "__none__";
const QUICK_PROMPTS = [
  "Identify all products in this photo with names, prices, and descriptions",
  "Extract every item from this shelf/counter photo so I can add them all",
  "Write clear descriptions and suggest categories for these items",
];

export function AiCatalogCopilot({
  store,
  triggerLabel = "AI Assistant",
  triggerVariant = "outline",
}: AiCatalogCopilotProps) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"chat" | "menu">(
    store.storeType === "restaurant" ? "menu" : "chat"
  );
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [pendingFiles, setPendingFiles] = useState<{ id: string; file: File; previewUrl: string }[]>(
    []
  );
  const [prompt, setPrompt] = useState("");
  const [drafts, setDrafts] = useState<DraftProductCard[]>([]);
  const [saving, setSaving] = useState(false);
  const [prevStoreId, setPrevStoreId] = useState(store.id);
  if (prevStoreId !== store.id) {
    setPrevStoreId(store.id);
    setTurns([]);
    setPendingFiles([]);
    setPrompt("");
    setDrafts([]);
  }

  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const createdBlobUrlsRef = useRef<string[]>([]);

  const { data: categoryTree } = useCategoryTree();
  const categoryOptions = useMemo(() => flattenCategories(categoryTree ?? []), [categoryTree]);
  const aiStatus = useAiStatus();
  const aiChat = useAiCatalogChat(store.id);
  const bulkCreate = useBulkCreateProducts(store.id);
  const uploadImage = useUploadImage();

  useEffect(() => {
    const urls = createdBlobUrlsRef.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  function trackBlobUrl(url: string) {
    createdBlobUrlsRef.current.push(url);
    return url;
  }

  function handleAttachFiles(fileList: FileList | null) {
    if (!fileList) return;
    const added: { id: string; file: File; previewUrl: string }[] = [];
    for (const file of Array.from(fileList)) {
      if (pendingFiles.length + added.length >= MAX_FILES) {
        toast.error(`Attach up to ${MAX_FILES} photos per message.`);
        break;
      }
      if (!ACCEPTED_TYPES.includes(file.type)) {
        toast.error(`${file.name}: only JPEG, PNG, or WebP supported.`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        toast.error(`${file.name}: max file size is 10 MB.`);
        continue;
      }
      added.push({
        id: crypto.randomUUID(),
        file,
        previewUrl: trackBlobUrl(URL.createObjectURL(file)),
      });
    }
    if (added.length > 0) {
      setPendingFiles((prev) => [...prev, ...added]);
    }
  }

  function removePendingFile(id: string) {
    setPendingFiles((prev) => prev.filter((f) => f.id !== id));
  }

  async function sendMessage(overrideText?: string) {
    const text = (overrideText ?? prompt).trim();
    if (!text && pendingFiles.length === 0) {
      toast.error("Type a message or attach product photo(s).");
      return;
    }

    const messageText =
      text || `Analyze ${pendingFiles.length} attached product photo(s) and extract catalog items.`;
    const filesToSend = pendingFiles.map((f) => f.file);
    const previewUrls = pendingFiles.map((f) => f.previewUrl);

    const userTurn: ChatTurn = {
      id: crypto.randomUUID(),
      role: "user",
      content: messageText,
      imagePreviews: previewUrls.length > 0 ? previewUrls : undefined,
    };

    const nextTurns = [...turns, userTurn];
    setTurns(nextTurns);
    setPrompt("");
    setPendingFiles([]);

    const historyPayload: CatalogChatMessageInput[] = nextTurns.map((t) => ({
      role: t.role,
      content: t.content,
    }));

    aiChat.mutate(
      { files: filesToSend, messages: historyPayload },
      {
        onSuccess: async (res) => {
          setTurns((prev) => [
            ...prev,
            { id: crypto.randomUUID(), role: "assistant", content: res.reply },
          ]);

          if (res.suggestedProducts.length > 0) {
            const newDrafts = await Promise.all(
              res.suggestedProducts.map(async (prod, idx) => {
                let croppedFile: File | null = null;
                let croppedPreviewUrl: string | null = null;

                if (prod.imageUrl && prod.cropBox) {
                  croppedFile = await cropImageToFile(
                    prod.imageUrl,
                    prod.cropBox,
                    `ai-product-${idx + 1}.jpg`
                  );
                  if (croppedFile) {
                    croppedPreviewUrl = trackBlobUrl(URL.createObjectURL(croppedFile));
                  }
                }

                return {
                  ...prod,
                  draftKey: crypto.randomUUID(),
                  selected: true,
                  croppedFile,
                  croppedPreviewUrl,
                  useCropped: Boolean(croppedFile),
                } satisfies DraftProductCard;
              })
            );

            setDrafts(newDrafts);
          }
        },
      }
    );
  }

  function updateDraft(draftKey: string, patch: Partial<DraftProductCard>) {
    setDrafts((prev) => prev.map((d) => (d.draftKey === draftKey ? { ...d, ...patch } : d)));
  }

  const selectedDrafts = drafts.filter((d) => d.selected);

  async function handleSaveSelected() {
    if (selectedDrafts.length === 0) {
      toast.error("Select at least one product draft to add.");
      return;
    }
    for (const d of selectedDrafts) {
      if (!d.name.trim() || !d.categoryId) {
        toast.error(`Every selected item needs a name and category.`);
        return;
      }
      if (!Number.isFinite(d.price) || d.price < 0) {
        toast.error(`Enter a valid non-negative price for "${d.name}".`);
        return;
      }
      if (d.discountPrice !== null && (d.discountPrice < 0 || d.discountPrice >= d.price)) {
        toast.error(`Discount price for "${d.name}" must be below regular price.`);
        return;
      }
    }

    setSaving(true);
    try {
      const items: CreateProductPayload[] = [];
      for (const draft of selectedDrafts) {
        let finalImageUrl = draft.imageUrl;
        if (draft.useCropped && draft.croppedFile) {
          const uploaded = await uploadImage.mutateAsync({
            file: draft.croppedFile,
            folder: "products",
          });
          finalImageUrl = uploaded.url;
        }

        const safeDiscount =
          draft.discountPrice !== null && draft.discountPrice >= 0 && draft.discountPrice < draft.price
            ? draft.discountPrice
            : undefined;

        items.push({
          name: draft.name.trim(),
          brand: draft.brand?.trim() || undefined,
          description: draft.description?.trim() || undefined,
          categoryId: draft.categoryId,
          barcode: draft.barcode?.trim() || undefined,
          price: Math.max(0, Number(draft.price) || 0),
          discountPrice: safeDiscount,
          stockQuantity: draft.trackInventory ? Math.max(0, Math.round(draft.stockQuantity)) : 0,
          trackInventory: draft.trackInventory,
          isAvailable: true,
          weight: draft.weight ?? undefined,
          tags: draft.tags.length > 0 ? draft.tags : undefined,
          foodType: draft.foodType ?? undefined,
          preparationTimeMins: draft.preparationTimeMins ?? undefined,
          requiresPrescription: draft.requiresPrescription,
          composition: draft.composition?.trim() || undefined,
          images: finalImageUrl ? [{ url: finalImageUrl, sortOrder: 0 }] : undefined,
          variants:
            draft.variants.length > 0
              ? draft.variants.map((v) => ({
                  name: v.name,
                  priceDelta: v.priceDelta,
                  stockQuantity: v.stockQuantity,
                }))
              : undefined,
        });
      }

      await bulkCreate.mutateAsync(items);
      setDrafts([]);
      setOpen(false);
    } catch {
      // Toast handled by hooks
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button type="button" variant={triggerVariant}>
          <Sparkles className="size-4 text-primary" />
          {triggerLabel}
        </Button>
      </SheetTrigger>

      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-3xl">
        <SheetHeader className="border-b border-border px-5 py-4 pr-10">
          <SheetTitle className="flex items-center gap-2">
            <Bot className="size-5 shrink-0 text-primary" />
            <span className="truncate">AI Assistant — {store.name}</span>
          </SheetTitle>
          <SheetDescription>
            Upload product or menu photos to extract items and details automatically.
          </SheetDescription>
        </SheetHeader>

        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as "chat" | "menu")}
          className="flex min-h-0 flex-1 flex-col gap-0"
        >
          <div className="border-b border-border px-5 py-2">
            <TabsList>
              <TabsTrigger value="chat">Product Photo &amp; Chat</TabsTrigger>
              <TabsTrigger value="menu">Menu Scan</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="chat" className="mt-0 flex min-h-0 flex-1 flex-col">
            <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
              {aiStatus.data && !aiStatus.data.configured && (
                <Alert>
                  <Info className="size-4" />
                  <AlertTitle>AI service not configured</AlertTitle>
                  <AlertDescription>
                    Set <code>OPENAI_API_KEY</code> in the backend environment to enable photo analysis.
                  </AlertDescription>
                </Alert>
              )}

          {turns.length === 0 && (
            <div className="flex flex-col gap-3 rounded-lg border border-dashed border-border bg-muted/30 p-4">
              <p className="text-sm font-medium text-foreground">Try asking or attaching a photo:</p>
              <div className="flex flex-wrap gap-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setPrompt(q)}
                    className="rounded-full border border-border bg-background px-3 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {turns.map((turn) => (
            <div
              key={turn.id}
              className={`flex flex-col gap-2 rounded-lg p-3 text-sm ${
                turn.role === "user"
                  ? "ml-8 bg-primary text-primary-foreground"
                  : "mr-6 border border-border bg-muted/50 text-foreground"
              }`}
            >
              {turn.imagePreviews && (
                <div className="flex flex-wrap gap-2">
                  {turn.imagePreviews.map((src, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={i}
                      src={src}
                      alt="Uploaded product"
                      className="size-16 rounded-md border border-background/30 object-cover"
                    />
                  ))}
                </div>
              )}
              <p className="whitespace-pre-wrap">{turn.content}</p>
            </div>
          ))}

          {aiChat.isPending && (
            <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Analyzing product details &amp; photos...
            </div>
          )}

          {/* Extracted Draft Product Cards */}
          {drafts.length > 0 && (
            <div className="flex flex-col gap-3 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">
                  Suggested products ({selectedDrafts.length} of {drafts.length} selected)
                </h3>
                <Button
                  type="button"
                  size="sm"
                  disabled={selectedDrafts.length === 0 || saving}
                  onClick={handleSaveSelected}
                >
                  {saving ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="size-4" />
                  )}
                  Add {selectedDrafts.length} to store
                </Button>
              </div>

              {drafts.map((draft) => {
                const activePreview =
                  draft.useCropped && draft.croppedPreviewUrl
                    ? draft.croppedPreviewUrl
                    : draft.imageUrl;

                return (
                  <div
                    key={draft.draftKey}
                    className={`flex flex-col gap-3 rounded-lg border p-3 ${
                      draft.selected ? "border-border bg-card" : "border-border/50 opacity-60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={draft.selected}
                          onCheckedChange={(v) =>
                            updateDraft(draft.draftKey, { selected: Boolean(v) })
                          }
                        />
                        <Badge variant="outline">{draft.categoryName}</Badge>
                        {draft.croppedFile && (
                          <Badge variant="secondary" className="gap-1 text-[10px]">
                            <Crop className="size-3" />
                            Auto-cropped
                          </Badge>
                        )}
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="size-7 text-destructive"
                        onClick={() =>
                          setDrafts((prev) => prev.filter((d) => d.draftKey !== draft.draftKey))
                        }
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>

                    <div className="flex gap-3">
                      {activePreview && (
                        <div className="flex shrink-0 flex-col items-center gap-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={activePreview}
                            alt={draft.name}
                            className="size-20 rounded-md border border-border object-cover"
                          />
                          {draft.croppedPreviewUrl && draft.imageUrl && (
                            <button
                              type="button"
                              className="text-[11px] text-primary hover:underline"
                              onClick={() =>
                                updateDraft(draft.draftKey, { useCropped: !draft.useCropped })
                              }
                            >
                              {draft.useCropped ? "Use full photo" : "Use crop"}
                            </button>
                          )}
                        </div>
                      )}

                      <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                        <Input
                          placeholder="Product name"
                          value={draft.name}
                          onChange={(e) => updateDraft(draft.draftKey, { name: e.target.value })}
                        />
                        <Select
                          value={draft.categoryId}
                          onValueChange={(val) => updateDraft(draft.draftKey, { categoryId: val })}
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

                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder="Price ₹"
                          value={draft.price}
                          onChange={(e) => {
                            const nextPrice = Math.max(0, Number(e.target.value) || 0);
                            updateDraft(draft.draftKey, {
                              price: nextPrice,
                              discountPrice:
                                draft.discountPrice !== null && draft.discountPrice >= nextPrice
                                  ? null
                                  : draft.discountPrice,
                            });
                          }}
                        />

                        {store.storeType === "restaurant" ? (
                          <Select
                            value={draft.foodType ?? NO_FOOD_TYPE}
                            onValueChange={(val) =>
                              updateDraft(draft.draftKey, {
                                foodType: val === NO_FOOD_TYPE ? null : (val as FoodType),
                              })
                            }
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Food type" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="veg">Veg</SelectItem>
                              <SelectItem value="non_veg">Non-veg</SelectItem>
                              <SelectItem value="egg">Egg</SelectItem>
                              <SelectItem value={NO_FOOD_TYPE}>Unspecified</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input
                            type="number"
                            min={0}
                            placeholder="Stock qty"
                            value={draft.stockQuantity}
                            onChange={(e) =>
                              updateDraft(draft.draftKey, {
                                stockQuantity: Math.max(0, Math.round(Number(e.target.value) || 0)),
                              })
                            }
                          />
                        )}
                      </div>
                    </div>

                    <Textarea
                      rows={2}
                      placeholder="Product description"
                      value={draft.description ?? ""}
                      onChange={(e) =>
                        updateDraft(draft.draftKey, { description: e.target.value || null })
                      }
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Composer footer */}
        <div className="border-t border-border bg-background p-4">
          <input
            ref={cameraRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              handleAttachFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <input
            ref={galleryRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              handleAttachFiles(e.target.files);
              e.target.value = "";
            }}
          />

          {pendingFiles.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {pendingFiles.map((item) => (
                <div key={item.id} className="relative size-14">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.previewUrl}
                    alt="Attachment"
                    className="size-full rounded-md border border-border object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removePendingFile(item.id)}
                    className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-destructive text-xs text-destructive-foreground"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-end gap-2">
            <Button
              type="button"
              size="icon"
              variant="outline"
              title="Take product photo"
              onClick={() => cameraRef.current?.click()}
            >
              <Camera className="size-4" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              title="Attach product or shelf photos"
              onClick={() => galleryRef.current?.click()}
            >
              <ImagePlus className="size-4" />
            </Button>
            <Textarea
              rows={2}
              placeholder="Ask AI to extract products, write descriptions, or adjust prices..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (!aiChat.isPending) {
                    void sendMessage();
                  }
                }
              }}
              className="min-h-10 resize-none"
            />
            <Button
              type="button"
              size="icon"
              disabled={aiChat.isPending}
              onClick={() => void sendMessage()}
            >
              {aiChat.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
            </Button>
          </div>
        </div>
          </TabsContent>

          <TabsContent value="menu" className="mt-0 min-h-0 flex-1 overflow-y-auto px-5 py-4">
            <MenuScannerWizard key={store.id} store={store} onSuccess={() => setOpen(false)} />
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
