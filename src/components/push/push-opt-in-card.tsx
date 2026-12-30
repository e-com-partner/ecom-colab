"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { Bell, BellOff, CheckCircle2, Info, Send, Smartphone, Trash2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n";
import {
  detectDeviceEnvironment,
  isFirebaseClientConfigured,
  registerPushDevice,
  type DeviceEnvironmentInfo,
} from "@/modules/push/firebase-client";

export type UserPushDeviceDTO = {
  id: string;
  deviceType: string;
  browser: string;
  isActive: boolean;
  createdAt: string;
  lastSeenAt: string;
};

type Props = {
  initialDevices: UserPushDeviceDTO[];
  onSendTest?: () => Promise<{
    ok: boolean;
    configured: boolean;
    deviceCount: number;
    successCount: number;
    failureCount: number;
    errors: string[];
  }>;
  title?: string;
  description?: string;
};

export function PushOptInCard({
  initialDevices,
  onSendTest,
  title,
  description,
}: Props) {
  const { t, locale } = useI18n();
  const displayTitle = title ?? t("account.pushCardTitle");
  const displayDescription = description ?? t("account.pushCardDesc");
  const dateLocale = locale === "ar" ? "ar-TN" : locale === "en" ? "en-GB" : "fr-FR";
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [envOverride, setEnvOverride] = useState<DeviceEnvironmentInfo | null>(null);
  const env = envOverride ?? (hydrated ? detectDeviceEnvironment() : null);
  const clientConfigured = hydrated ? isFirebaseClientConfigured() : true;
  const [devices, setDevices] = useState<UserPushDeviceDTO[]>(initialDevices);
  const [registering, setRegistering] = useState(false);
  const [testPending, startTestTransition] = useTransition();
  const [testResult, setTestResult] = useState<string | null>(null);

  async function handleEnable() {
    setRegistering(true);
    setTestResult(null);
    try {
      const res = await registerPushDevice();
      setEnvOverride(detectDeviceEnvironment());
      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      const nowIso = new Date().toISOString();
      setDevices((prev) => {
        const filtered = prev.filter((d) => d.id !== res.device.id);
        return [
          {
            id: res.device.id,
            deviceType: res.device.deviceType,
            browser: res.device.browser,
            isActive: true,
            createdAt: nowIso,
            lastSeenAt: nowIso,
          },
          ...filtered,
        ];
      });
      toast.success(t("account.pushActivatedSuccess"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("account.pushActivationFailed"));
    } finally {
      setRegistering(false);
    }
  }

  async function handleRemoveDevice(deviceId: string) {
    const res = await fetch(`/api/push/devices?id=${encodeURIComponent(deviceId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setDevices((prev) => prev.filter((d) => d.id !== deviceId));
      toast.success(t("account.pushDeviceRemovedSuccess"));
    } else {
      toast.error(t("account.pushDeviceRemoveError"));
    }
  }

  function handleSendTest() {
    if (!onSendTest) return;
    setTestResult(null);
    startTestTransition(async () => {
      const res = await onSendTest();
      if (res.ok) {
        const msg = t("account.pushTestSentSuccess", {
          sent: res.successCount,
          total: res.deviceCount,
        });
        setTestResult(msg);
        toast.success(msg);
      } else {
        const errDetail = res.errors.join(" | ") || t("account.pushTestFailed");
        setTestResult(
          t("account.pushTestFailedDetail", {
            failed: res.failureCount,
            total: res.deviceCount,
            detail: errDetail,
          }),
        );
        toast.error(errDetail);
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base">{displayTitle}</CardTitle>
              <CardDescription>{displayDescription}</CardDescription>
            </div>
          </div>
          {env && (
            <Badge variant={env.permission === "granted" ? "default" : "secondary"}>
              {env.permission === "granted"
                ? t("account.pushPermissionGranted")
                : env.permission === "denied"
                  ? t("account.pushPermissionDenied")
                  : env.permission === "default"
                    ? t("account.pushStatusInactive")
                    : t("account.pushStatusUnsupported")}
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {!clientConfigured && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              {t("account.pushFirebaseIncomplete")}
            </div>
          </div>
        )}

        {env?.needsIosInstall && (
          <div className="flex items-start gap-2.5 rounded-lg border border-blue-500/30 bg-blue-500/10 p-3 text-xs text-blue-900 dark:text-blue-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1">
              <p className="font-semibold">{t("account.pushIosTitle")}</p>
              <ol className="list-decimal space-y-0.5 ps-4">
                <li>{t("account.pushIosStep1")}</li>
                <li>{t("account.pushIosStep2")}</li>
                <li>{t("account.pushIosStep3")}</li>
              </ol>
            </div>
          </div>
        )}

        {env && !env.needsIosInstall && !env.isSupported && (
          <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
            <BellOff className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {t("account.pushNotSupported")}
            </span>
          </div>
        )}

        {env?.permission === "denied" && (
          <div className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            <BellOff className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {t("account.pushPermissionBlocked")}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            onClick={handleEnable}
            disabled={registering || !env?.isSupported || !clientConfigured || env?.permission === "denied"}
          >
            <Bell className="me-2 h-4 w-4" />
            {registering
              ? t("account.pushActivating")
              : env?.permission === "granted"
                ? t("account.pushRefreshDevice")
                : t("account.pushEnable")}
          </Button>

          {onSendTest && (
            <Button
              type="button"
              variant="outline"
              onClick={handleSendTest}
              disabled={testPending || devices.length === 0}
            >
              <Send className="me-2 h-4 w-4" />
              {testPending ? t("account.pushSending") : t("account.pushSendTest")}
            </Button>
          )}
        </div>

        {testResult && (
          <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{testResult}</span>
          </div>
        )}

        {devices.length > 0 && (
          <div className="space-y-2 pt-2">
            <div className="text-xs font-medium text-muted-foreground">
              {t("account.pushRegisteredDevices", { count: devices.length })}
            </div>
            <div className="divide-y divide-border rounded-lg border border-border">
              {devices.map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <Smartphone className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <div className="font-medium text-foreground">
                        {d.browser} · <span className="capitalize">{d.deviceType}</span>
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {t("account.pushLastActivityOn", {
                          date: new Date(d.lastSeenAt).toLocaleString(dateLocale),
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={d.isActive ? "default" : "secondary"}>
                      {d.isActive ? t("account.pushDeviceActive") : t("account.pushDeviceInactive")}
                    </Badge>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => handleRemoveDevice(d.id)}
                      title={t("account.pushRemoveDeviceTitle")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
