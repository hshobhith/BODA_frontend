"use client";

import { useState } from "react";
import { CheckCircle2, Info, Loader2, MessageCircle, Save, Send, ShieldCheck } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { Store } from "@/types/store";
import {
  useSaveWhatsappNumber,
  useSendWhatsappOtp,
  useUpdateWhatsappPreferences,
  useVerifyWhatsappOtp,
  useWhatsappStatus,
} from "../hooks";

interface WhatsappVerificationCardProps {
  store: Store;
  compact?: boolean;
}

export function WhatsappVerificationCard({ store, compact = false }: WhatsappVerificationCardProps) {
  const [phoneInput, setPhoneInput] = useState(store.whatsappNumber ?? store.phone ?? "");
  const [otpCode, setOtpCode] = useState("");
  const [otpSentInfo, setOtpSentInfo] = useState<{
    normalizedPhone: string;
    deliveryMode: "meta_api" | "dev_fallback";
  } | null>(null);
  const [editingNumber, setEditingNumber] = useState(false);

  const statusQuery = useWhatsappStatus();
  const saveNumber = useSaveWhatsappNumber(store.id);
  const sendOtp = useSendWhatsappOtp(store.id);
  const verifyOtp = useVerifyWhatsappOtp(store.id);
  const updatePrefs = useUpdateWhatsappPreferences(store.id);

  const waConfig = statusQuery.data;
  const requireOtp = waConfig?.requireOtpVerification ?? false;
  const isVerified = Boolean(store.whatsappVerifiedAt && store.whatsappNumber);
  const isActive = requireOtp ? isVerified : Boolean(store.whatsappNumber);
  const alertsEnabled = store.whatsappNotificationsEnabled ?? true;

  function handleSaveNumber() {
    if (!phoneInput.trim()) return;
    saveNumber.mutate(phoneInput.trim(), {
      onSuccess: (updated) => {
        setPhoneInput(updated.whatsappNumber ?? "");
        setEditingNumber(false);
        setOtpSentInfo(null);
      },
    });
  }

  function handleRemoveNumber() {
    saveNumber.mutate("", {
      onSuccess: () => {
        setPhoneInput("");
        setEditingNumber(false);
        setOtpSentInfo(null);
      },
    });
  }

  function handleSendOtp() {
    if (!phoneInput.trim()) return;
    sendOtp.mutate(phoneInput.trim(), {
      onSuccess: (res) => {
        setPhoneInput(res.normalizedPhone);
        setOtpSentInfo({
          normalizedPhone: res.normalizedPhone,
          deliveryMode: res.deliveryMode,
        });
        setOtpCode("");
      },
    });
  }

  function handleVerifyOtp() {
    const trimmed = otpCode.trim();
    if (!/^\d{6}$/.test(trimmed)) return;
    verifyOtp.mutate(trimmed, {
      onSuccess: () => {
        setOtpSentInfo(null);
        setOtpCode("");
        setEditingNumber(false);
      },
    });
  }

  const showSetupForm = !isActive || editingNumber;

  return (
    <Card>
      <CardHeader className={compact ? "pb-3" : undefined}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
              <MessageCircle className="size-4" />
            </span>
            <div>
              <CardTitle className="text-base">WhatsApp Order & Request Alerts</CardTitle>
              <CardDescription>
                {requireOtp
                  ? "Verify your WhatsApp number via OTP to receive customer orders and messages directly on WhatsApp."
                  : "Save your WhatsApp number to receive customer orders and messages on WhatsApp."}
              </CardDescription>
            </div>
          </div>

          {isVerified ? (
            <Badge className="gap-1 bg-emerald-600 text-white">
              <CheckCircle2 className="size-3.5" />
              Verified
            </Badge>
          ) : !requireOtp && store.whatsappNumber ? (
            <Badge className="gap-1 bg-emerald-600 text-white">
              <CheckCircle2 className="size-3.5" />
              Saved
            </Badge>
          ) : (
            <Badge variant="secondary">{requireOtp ? "Not verified" : "Not set"}</Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {waConfig && !waConfig.configured && (
          <Alert>
            <Info className="size-4" />
            <AlertTitle>
              {waConfig.devFallback ? "Local Sandbox Mode Active" : "Meta WhatsApp API not configured"}
            </AlertTitle>
            <AlertDescription>
              {waConfig.devFallback
                ? "Meta Cloud API tokens are not set yet. WhatsApp previews and alerts are sent to Mailpit (localhost:8025) and backend logs for local testing."
                : "Set WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in the backend environment to send live WhatsApp messages."}
            </AlertDescription>
          </Alert>
        )}

        {isActive && !editingNumber && (
          <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium text-foreground">{store.whatsappNumber}</span>
              <span className="text-xs text-muted-foreground">
                {store.whatsappVerifiedAt
                  ? `Verified on ${new Date(store.whatsappVerifiedAt).toLocaleDateString()}`
                  : "Saved for WhatsApp order & request alerts"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={alertsEnabled}
                  disabled={updatePrefs.isPending}
                  onCheckedChange={(checked) => updatePrefs.mutate(checked)}
                />
                <span>{alertsEnabled ? "Alerts on" : "Paused"}</span>
              </label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setPhoneInput(store.whatsappNumber ?? "");
                  setEditingNumber(true);
                }}
              >
                Change number
              </Button>
            </div>
          </div>
        )}

        {showSetupForm && (
          <div className="flex flex-col gap-3">
            <Field>
              <FieldLabel htmlFor={`wa-phone-${store.id}`}>WhatsApp number</FieldLabel>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id={`wa-phone-${store.id}`}
                  type="tel"
                  placeholder="+919876543210"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="sm:max-w-xs"
                />
                <div className="flex flex-wrap gap-2">
                  {requireOtp ? (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={sendOtp.isPending || !phoneInput.trim()}
                      onClick={handleSendOtp}
                    >
                      {sendOtp.isPending ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Send className="size-4" />
                      )}
                      {otpSentInfo ? "Resend OTP" : "Send OTP"}
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        disabled={saveNumber.isPending || !phoneInput.trim()}
                        onClick={handleSaveNumber}
                      >
                        {saveNumber.isPending ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Save className="size-4" />
                        )}
                        Save number
                      </Button>
                      {store.whatsappNumber && (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={saveNumber.isPending}
                          onClick={handleRemoveNumber}
                        >
                          Remove
                        </Button>
                      )}
                    </>
                  )}
                  {editingNumber && isActive && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setEditingNumber(false);
                        setOtpSentInfo(null);
                      }}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
              <FieldDescription>
                Include country code (e.g. +919876543210). Bare 10-digit Indian numbers automatically use +91.
              </FieldDescription>
            </Field>

            {requireOtp && otpSentInfo && (
              <div className="flex flex-col gap-2 rounded-lg border border-dashed border-emerald-500/40 bg-emerald-500/5 p-3">
                <p className="text-sm text-foreground">
                  {otpSentInfo.deliveryMode === "dev_fallback"
                    ? `Sandbox OTP generated for ${otpSentInfo.normalizedPhone} — open Mailpit (localhost:8025) or backend logs to read the 6-digit code.`
                    : `Enter the 6-digit OTP sent on WhatsApp to ${otpSentInfo.normalizedPhone}.`}
                </p>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="6-digit OTP"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="font-mono tracking-widest sm:max-w-[180px]"
                  />
                  <Button
                    type="button"
                    disabled={verifyOtp.isPending || !/^\d{6}$/.test(otpCode.trim())}
                    onClick={handleVerifyOtp}
                  >
                    {verifyOtp.isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="size-4" />
                    )}
                    Verify number
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
