"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DeliverySettingsForm } from "@/features/seller/components/delivery-settings-form";
import { StoreRejectedNotice } from "@/features/seller/components/store-rejected-notice";
import { StoreSettingsForm } from "@/features/seller/components/store-settings-form";
import { StoreStatusToggle } from "@/features/seller/components/store-status-toggle";
import { WhatsappVerificationCard } from "@/features/seller/components/whatsapp-verification-card";
import { WorkingHoursEditor } from "@/features/seller/components/working-hours-editor";
import { useMyStore, useSelectedStoreId } from "@/features/seller/hooks";

export default function SellerStorePage() {
  const selectedStoreId = useSelectedStoreId();
  const storeQuery = useMyStore(Boolean(selectedStoreId), selectedStoreId);
  const store = storeQuery.data;

  if (!store) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Store settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your store&apos;s details, hours, and delivery options.
        </p>
      </div>

      {store.approvalStatus === "rejected" && (
        <StoreRejectedNotice store={store} showEditLink={false} />
      )}

      <StoreStatusToggle store={store} />

      <Tabs defaultValue="basic">
        <TabsList className="max-w-full overflow-x-auto">
          <TabsTrigger value="basic">Basic info</TabsTrigger>
          <TabsTrigger value="whatsapp">WhatsApp alerts</TabsTrigger>
          <TabsTrigger value="hours">Working hours</TabsTrigger>
          <TabsTrigger value="delivery">Delivery settings</TabsTrigger>
        </TabsList>
        <TabsContent value="basic" className="pt-4">
          <StoreSettingsForm key={store.id} store={store} />
        </TabsContent>
        <TabsContent value="whatsapp" className="pt-4">
          <WhatsappVerificationCard key={store.id} store={store} />
        </TabsContent>
        <TabsContent value="hours" className="pt-4">
          <WorkingHoursEditor key={store.id} storeId={store.id} />
        </TabsContent>
        <TabsContent value="delivery" className="pt-4">
          <DeliverySettingsForm key={store.id} store={store} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
