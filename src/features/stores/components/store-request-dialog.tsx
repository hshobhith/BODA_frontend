"use client";

import { useState } from "react";
import { Loader2, MessageCircle, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuthStore } from "@/store/auth-store";
import type { ApiError } from "@/types/api";
import type { Store } from "@/types/store";
import { storesApi } from "../api";

interface StoreRequestDialogProps {
  store: Store;
}

export function StoreRequestDialog({ store }: StoreRequestDialogProps) {
  const user = useAuthStore((s) => s.user);
  const [open, setOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen && user) {
      setCustomerName((prev) => prev || user.fullName || "");
      setCustomerPhone((prev) => prev || user.phone || "");
    }
    setOpen(nextOpen);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customerName.trim() || !message.trim()) {
      toast.error("Please enter your name and message.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await storesApi.sendRequest(store.slug || store.id, {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim() || undefined,
        message: message.trim(),
      });

      toast.success(
        res.whatsappDelivery.sent
          ? `Sent to ${store.name} on WhatsApp and their seller dashboard.`
          : `Sent to ${store.name}'s seller dashboard.`
      );
      setMessage("");
      setOpen(false);
    } catch (err) {
      const apiErr = err as ApiError | undefined;
      toast.error(apiErr?.message || "Could not send request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="gap-1.5">
          <MessageCircle className="size-4 text-emerald-600 dark:text-emerald-400" />
          Ask / Request store
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Message {store.name}</DialogTitle>
          <DialogDescription>
            {store.whatsappVerifiedAt
              ? "Your request will be forwarded straight to the store owner's verified WhatsApp and dashboard."
              : store.whatsappNumber && store.whatsappNotificationsEnabled
                ? "Your request will be forwarded straight to the store owner's WhatsApp and dashboard."
                : "Send a product inquiry or custom request directly to the store owner."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="store-req-name">Your name</FieldLabel>
            <Input
              id="store-req-name"
              maxLength={80}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Priya Nair"
              required
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="store-req-phone">Phone / WhatsApp (optional)</FieldLabel>
            <Input
              id="store-req-phone"
              type="tel"
              maxLength={20}
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="+919876543210"
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="store-req-msg">What do you need?</FieldLabel>
            <Textarea
              id="store-req-msg"
              rows={4}
              maxLength={1000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Ask about availability, custom meal preferences, or bulk quantities..."
              required
            />
          </Field>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
              Send request
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
