"use client";

import { Loader2 } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { UpdateStorePayload } from "../api";
import { useUpdateStore, useWhatsappStatus } from "../hooks";
import { STORE_VISIBILITY_OPTIONS, storeSchema, type StoreFormValues } from "../schemas";
import { normalizeClientHttpUrl } from "@/lib/url";
import { normalizeClientPhone } from "@/lib/validators/auth";
import { STORE_TYPE_META, type Store } from "@/types/store";
import { ContactPhonesField } from "./contact-phones-field";
import { ImageUploader } from "./image-uploader";
import { OnlineLinksField } from "./online-links-field";
import { StoreLocationSection, useStoreLocation } from "./store-location-section";

interface StoreSettingsFormProps {
  store: Store;
}

/** `PATCH /stores/me/store` form for editing an existing store's basic info. */
export function StoreSettingsForm({ store }: StoreSettingsFormProps) {
  const updateStore = useUpdateStore(store.id);
  const requireOtp = useWhatsappStatus().data?.requireOtpVerification ?? false;

  const form = useForm<StoreFormValues>({
    resolver: zodResolver(storeSchema),
    defaultValues: {
      name: store.name,
      logoUrl: store.logoUrl ?? "",
      bannerUrl: store.bannerUrl ?? "",
      description: store.description ?? "",
      storeType: store.storeType ?? "retail",
      businessType: store.businessType ?? "",
      gstNumber: store.gstNumber ?? "",
      licenseInfo: store.licenseInfo ?? "",
      phone: store.phone ?? "",
      contactPhones:
        store.contactPhones && store.contactPhones.length > 0
          ? store.contactPhones
          : [{ label: "Primary", phone: store.phone ?? "" }],
      whatsappNumber: store.whatsappNumber ?? "",
      email: store.email ?? "",
      websiteUrl: store.websiteUrl ?? "",
      socialLinks: store.socialLinks ?? [],
      addressLine: store.addressLine ?? "",
      city: store.city ?? "",
      state: store.state ?? "",
      country: store.country ?? "India",
      pincode: store.pincode ?? "",
      // No fallback point: a store without a saved pin has to set one.
      lat: store.lat ?? undefined,
      lng: store.lng ?? undefined,
      visibilityType: (store.visibilityType as StoreFormValues["visibilityType"]) ?? "radius_10",
    },
  });
  const location = useStoreLocation(form);

  const visibilityType = useWatch({ control: form.control, name: "visibilityType" });
  const logoUrl = useWatch({ control: form.control, name: "logoUrl" });
  const bannerUrl = useWatch({ control: form.control, name: "bannerUrl" });

  const storeTypeMeta = STORE_TYPE_META[store.storeType ?? "retail"];

  function onSubmit(values: StoreFormValues) {
    const normalizedPhones = values.contactPhones.map((entry) => ({
      label: entry.label.trim(),
      phone: normalizeClientPhone(entry.phone),
    }));
    const normalizedSocialLinks = values.socialLinks.map((entry) => ({
      label: entry.label.trim(),
      url: normalizeClientHttpUrl(entry.url),
    }));
    const payload: UpdateStorePayload & { storeType?: unknown } = {
      ...values,
      phone: normalizedPhones[0]?.phone || normalizeClientPhone(values.phone || ""),
      contactPhones: normalizedPhones,
      websiteUrl: values.websiteUrl?.trim() ? normalizeClientHttpUrl(values.websiteUrl) : "",
      socialLinks: normalizedSocialLinks,
      // Send empty string when cleared so the backend resets whatsappNumber & verification.
      whatsappNumber: values.whatsappNumber?.trim()
        ? normalizeClientPhone(values.whatsappNumber)
        : "",
      logoUrl: values.logoUrl || undefined,
      bannerUrl: values.bannerUrl || undefined,
      description: values.description || undefined,
      gstNumber: values.gstNumber || undefined,
      licenseInfo: values.licenseInfo || undefined,
    };
    // storeType is only in the form for the licence rule; the API rejects it on update.
    delete payload.storeType;
    updateStore.mutate(payload);
  }

  return (
    <form
      noValidate
      onSubmit={async (event) => {
        event.preventDefault();
        // Match the pin to a just-edited address before validating and saving.
        await location.flush();
        await form.handleSubmit(onSubmit)();
      }}
      className="flex flex-col gap-6"
    >
      <FieldGroup>
        <p className="text-sm text-muted-foreground">
          Store type: <span className="font-medium text-foreground">{storeTypeMeta.label}</span>
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <ImageUploader
            value={logoUrl ? [logoUrl] : []}
            onChange={(urls) => form.setValue("logoUrl", urls[0] ?? "", { shouldDirty: true })}
            multiple={false}
            folder="stores"
            label="Store logo"
          />
          <ImageUploader
            value={bannerUrl ? [bannerUrl] : []}
            onChange={(urls) => form.setValue("bannerUrl", urls[0] ?? "", { shouldDirty: true })}
            multiple={false}
            folder="stores"
            label="Store banner"
          />
        </div>

        <Field data-invalid={!!form.formState.errors.name}>
          <FieldLabel htmlFor="settings-name">Store name</FieldLabel>
          <Input id="settings-name" {...form.register("name")} />
          <FieldError errors={[form.formState.errors.name]} />
        </Field>

        <Field data-invalid={!!form.formState.errors.description}>
          <FieldLabel htmlFor="settings-description">Description</FieldLabel>
          <Textarea id="settings-description" {...form.register("description")} />
          <FieldError errors={[form.formState.errors.description]} />
        </Field>

        <StoreLocationSection form={form} location={location} idPrefix="settings-" />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!form.formState.errors.businessType}>
            <FieldLabel htmlFor="settings-businessType">Business type</FieldLabel>
            <Input id="settings-businessType" {...form.register("businessType")} />
            <FieldError errors={[form.formState.errors.businessType]} />
          </Field>
          <Field data-invalid={!!form.formState.errors.visibilityType}>
            <FieldLabel htmlFor="settings-visibilityType">Visibility</FieldLabel>
            <Select
              value={visibilityType}
              onValueChange={(value) =>
                form.setValue("visibilityType", value as StoreFormValues["visibilityType"], {
                  shouldValidate: true,
                })
              }
            >
              <SelectTrigger id="settings-visibilityType" className="w-full">
                <SelectValue placeholder="Select visibility" />
              </SelectTrigger>
              <SelectContent>
                {STORE_VISIBILITY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError errors={[form.formState.errors.visibilityType]} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!form.formState.errors.gstNumber}>
            <FieldLabel htmlFor="settings-gstNumber">GST number (optional)</FieldLabel>
            <Input id="settings-gstNumber" {...form.register("gstNumber")} />
            <FieldError errors={[form.formState.errors.gstNumber]} />
          </Field>
          <Field data-invalid={!!form.formState.errors.licenseInfo}>
            <FieldLabel htmlFor="settings-licenseInfo">
              {storeTypeMeta.licenceLabel ?? "License info (optional)"}
            </FieldLabel>
            <Input id="settings-licenseInfo" {...form.register("licenseInfo")} />
            <FieldError errors={[form.formState.errors.licenseInfo]} />
          </Field>
        </div>

        <ContactPhonesField form={form} idPrefix="settings-" />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!form.formState.errors.email}>
            <FieldLabel htmlFor="settings-email">Email</FieldLabel>
            <Input id="settings-email" type="email" {...form.register("email")} />
            <FieldError errors={[form.formState.errors.email]} />
          </Field>
          <Field data-invalid={!!form.formState.errors.whatsappNumber}>
            <FieldLabel htmlFor="settings-whatsappNumber">
              {requireOtp
                ? "WhatsApp number (changing resets OTP verification)"
                : "WhatsApp number (optional — for order & request alerts)"}
            </FieldLabel>
            <Input
              id="settings-whatsappNumber"
              type="tel"
              placeholder="+919876543210"
              {...form.register("whatsappNumber")}
            />
            <FieldError errors={[form.formState.errors.whatsappNumber]} />
          </Field>
        </div>

        <OnlineLinksField form={form} idPrefix="settings-" />

        <Button type="submit" disabled={updateStore.isPending} className="w-fit">
          {updateStore.isPending && <Loader2 className="size-4 animate-spin" />}
          Save changes
        </Button>
      </FieldGroup>
    </form>
  );
}
