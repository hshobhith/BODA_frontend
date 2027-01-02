"use client";

import { Globe, Plus, Share2, Trash2 } from "lucide-react";
import { useFieldArray, type UseFormReturn } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { StoreFormValues } from "../schemas";

const SOCIAL_PRESETS = [
  { label: "Instagram", placeholder: "https://instagram.com/yourstore" },
  { label: "Facebook", placeholder: "https://facebook.com/yourstore" },
  { label: "YouTube", placeholder: "https://youtube.com/@yourstore" },
  { label: "X (Twitter)", placeholder: "https://x.com/yourstore" },
  { label: "LinkedIn", placeholder: "https://linkedin.com/company/yourstore" },
  { label: "Google Business", placeholder: "https://maps.google.com/..." },
] as const;

const MAX_SOCIAL_LINKS = 10;

interface OnlineLinksFieldProps {
  form: UseFormReturn<StoreFormValues>;
  idPrefix?: string;
}

/** Private store website + custom-labeled social media links (up to 10). */
export function OnlineLinksField({ form, idPrefix = "" }: OnlineLinksFieldProps) {
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "socialLinks",
  });

  const arrayError = form.formState.errors.socialLinks;
  const rootArrayMessage =
    typeof arrayError?.message === "string"
      ? arrayError.message
      : typeof arrayError?.root?.message === "string"
        ? arrayError.root.message
        : undefined;

  const usedLabels = new Set(fields.map((f) => (f.label || "").trim().toLowerCase()));

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border p-4">
      <Field data-invalid={!!form.formState.errors.websiteUrl}>
        <FieldLabel htmlFor={`${idPrefix}websiteUrl`} className="flex items-center gap-1.5">
          <Globe className="size-3.5" />
          Private website URL (optional)
        </FieldLabel>
        <Input
          id={`${idPrefix}websiteUrl`}
          type="url"
          placeholder="https://www.yourstore.com"
          {...form.register("websiteUrl")}
        />
        <p className="text-xs text-muted-foreground">
          Have your own website? Add it here so shoppers can visit directly from your store page.
        </p>
        <FieldError errors={[form.formState.errors.websiteUrl]} />
      </Field>

      <div className="border-t border-border/70 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <FieldLabel className="flex items-center gap-1.5 text-sm font-medium">
              <Share2 className="size-3.5" />
              Social media links (optional)
            </FieldLabel>
            <p className="text-xs text-muted-foreground">
              Add any social profile with its platform name (e.g. Instagram, YouTube, Facebook).
            </p>
          </div>
          {fields.length < MAX_SOCIAL_LINKS && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1"
              onClick={() => append({ label: "", url: "" })}
            >
              <Plus className="size-3.5" />
              Add link
            </Button>
          )}
        </div>

        {fields.length < MAX_SOCIAL_LINKS && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {SOCIAL_PRESETS.slice(0, 4).map((preset) => {
              const alreadyAdded = usedLabels.has(preset.label.toLowerCase());
              if (alreadyAdded) return null;
              return (
                <Button
                  key={preset.label}
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="h-7 gap-1 rounded-full px-2.5 text-xs"
                  onClick={() => append({ label: preset.label, url: "" })}
                >
                  <Plus className="size-3" />
                  {preset.label}
                </Button>
              );
            })}
          </div>
        )}

        {fields.length > 0 && (
          <div className="mt-3 flex flex-col gap-3">
            {fields.map((field, index) => {
              const rowError = form.formState.errors.socialLinks?.[index];
              const matchedPreset = SOCIAL_PRESETS.find(
                (p) => p.label.toLowerCase() === (field.label || "").trim().toLowerCase()
              );
              return (
                <div
                  key={field.id}
                  className="grid grid-cols-1 gap-2 rounded-md bg-muted/30 p-3 sm:grid-cols-[170px_1fr_auto] sm:items-start"
                >
                  <Field data-invalid={!!rowError?.label}>
                    <FieldLabel
                      htmlFor={`${idPrefix}socialLinks-${index}-label`}
                      className="text-xs"
                    >
                      Platform / Name
                    </FieldLabel>
                    <Input
                      id={`${idPrefix}socialLinks-${index}-label`}
                      placeholder="e.g. Instagram"
                      list={`${idPrefix}social-platform-presets`}
                      {...form.register(`socialLinks.${index}.label`)}
                    />
                    <FieldError errors={[rowError?.label]} />
                  </Field>

                  <Field data-invalid={!!rowError?.url}>
                    <FieldLabel htmlFor={`${idPrefix}socialLinks-${index}-url`} className="text-xs">
                      Profile URL
                    </FieldLabel>
                    <Input
                      id={`${idPrefix}socialLinks-${index}-url`}
                      type="url"
                      placeholder={matchedPreset?.placeholder ?? "https://instagram.com/yourstore"}
                      {...form.register(`socialLinks.${index}.url`)}
                    />
                    <FieldError errors={[rowError?.url]} />
                  </Field>

                  <div className="flex items-center justify-end pt-1 sm:pt-6">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      title="Remove social link"
                      aria-label="Remove social link"
                      className="text-destructive hover:text-destructive"
                      onClick={() => remove(index)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <datalist id={`${idPrefix}social-platform-presets`}>
          {SOCIAL_PRESETS.map((preset) => (
            <option key={preset.label} value={preset.label} />
          ))}
        </datalist>

        {rootArrayMessage && <p className="mt-2 text-xs text-destructive">{rootArrayMessage}</p>}
      </div>
    </div>
  );
}
