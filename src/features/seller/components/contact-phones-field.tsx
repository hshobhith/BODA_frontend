"use client";

import { ArrowUp, Phone, Plus, Trash2 } from "lucide-react";
import { useFieldArray, type UseFormReturn } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { StoreFormValues } from "../schemas";

const LABEL_SUGGESTIONS = ["Primary", "Orders", "Support", "Delivery", "WhatsApp"];
const MAX_PHONES = 10;

interface ContactPhonesFieldProps {
  form: UseFormReturn<StoreFormValues>;
  idPrefix?: string;
}

export function ContactPhonesField({ form, idPrefix = "" }: ContactPhonesFieldProps) {
  const { fields, append, remove, swap } = useFieldArray({
    control: form.control,
    name: "contactPhones",
  });

  const arrayError = form.formState.errors.contactPhones;
  const rootArrayMessage =
    typeof arrayError?.message === "string"
      ? arrayError.message
      : typeof arrayError?.root?.message === "string"
        ? arrayError.root.message
        : undefined;

  function makePrimary(index: number) {
    if (index === 0) return;
    swap(0, index);
    const nextPrimary = form.getValues("contactPhones.0.phone");
    if (nextPrimary) {
      form.setValue("phone", nextPrimary, { shouldDirty: true });
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <FieldLabel className="flex items-center gap-1.5 text-sm font-medium">
            <Phone className="size-3.5" />
            Store contact phone numbers
          </FieldLabel>
          <p className="text-xs text-muted-foreground">
            First number is the primary contact printed on invoices and store header.
          </p>
        </div>
        {fields.length < MAX_PHONES && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const nextDefaultLabel =
                LABEL_SUGGESTIONS[fields.length] ?? `Line ${fields.length + 1}`;
              append({ label: nextDefaultLabel, phone: "" });
            }}
            className="gap-1"
          >
            <Plus className="size-3.5" />
            Add number
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-3">
        {fields.map((field, index) => {
          const rowError = form.formState.errors.contactPhones?.[index];
          return (
            <div
              key={field.id}
              className="grid grid-cols-1 gap-2 rounded-md bg-muted/30 p-3 sm:grid-cols-[160px_1fr_auto] sm:items-start"
            >
              <Field data-invalid={!!rowError?.label}>
                <FieldLabel htmlFor={`${idPrefix}contactPhones-${index}-label`} className="text-xs">
                  Label
                </FieldLabel>
                <Input
                  id={`${idPrefix}contactPhones-${index}-label`}
                  placeholder="Primary / Orders"
                  list={`${idPrefix}phone-label-presets`}
                  {...form.register(`contactPhones.${index}.label`)}
                />
                <FieldError errors={[rowError?.label]} />
              </Field>

              <Field data-invalid={!!rowError?.phone}>
                <FieldLabel htmlFor={`${idPrefix}contactPhones-${index}-phone`} className="text-xs">
                  {index === 0 ? "Primary phone" : `Phone ${index + 1}`}
                </FieldLabel>
                <Input
                  id={`${idPrefix}contactPhones-${index}-phone`}
                  type="tel"
                  placeholder="+919876543210"
                  {...form.register(`contactPhones.${index}.phone`, {
                    onChange: (e) => {
                      if (index === 0) {
                        form.setValue("phone", e.target.value, { shouldDirty: true });
                      }
                    },
                  })}
                />
                <FieldError errors={[rowError?.phone]} />
              </Field>

              <div className="flex items-center justify-end gap-1 pt-1 sm:pt-6">
                {index > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Make primary"
                    aria-label="Make primary phone"
                    onClick={() => makePrimary(index)}
                  >
                    <ArrowUp className="size-4" />
                  </Button>
                )}
                {fields.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Remove number"
                    aria-label="Remove phone number"
                    className="text-destructive hover:text-destructive"
                    onClick={() => {
                      remove(index);
                      if (index === 0) {
                        const fallback = form.getValues("contactPhones.0.phone") ?? "";
                        form.setValue("phone", fallback, { shouldDirty: true });
                      }
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <datalist id={`${idPrefix}phone-label-presets`}>
        {LABEL_SUGGESTIONS.map((label) => (
          <option key={label} value={label} />
        ))}
      </datalist>

      {rootArrayMessage && (
        <p className="text-xs text-destructive">{rootArrayMessage}</p>
      )}
    </div>
  );
}
