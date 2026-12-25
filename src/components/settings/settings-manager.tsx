"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PrinterConnectionType } from "@prisma/client";
import { KeyRound, Loader2, Printer, Receipt, Save, Store, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { StatusBanner } from "@/components/shared/status-banner";
import { buildReceiptEscPos, uint8ToBase64 } from "@/lib/escpos";

export interface ShopSettingsDTO {
  shopName: string;
  address: string;
  phone: string;
  email: string;
  taxId: string;
  logoUrl: string | null;
  currencySymbol: string;
  currencyCode: string;
  invoicePrefix: string;
  defaultTaxRate: string;
  taxInclusive: boolean;
  receiptFooter: string;
  printerPaperWidthMm: 58 | 80;
  printerConnectionType: PrinterConnectionType;
  printerTarget: string;
  autoPrintReceipt: boolean;
  openCashDrawer: boolean;
}

interface SettingsManagerProps {
  initial: ShopSettingsDTO;
  canUploadLogo: boolean;
}

export function SettingsManager({ initial, canUploadLogo }: SettingsManagerProps) {
  const router = useRouter();
  const [form, setForm] = useState<ShopSettingsDTO>(initial);
  const [saving, setSaving] = useState(false);
  const [testingPrint, setTestingPrint] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Separate password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordBanner, setPasswordBanner] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName: form.shopName,
          address: form.address,
          phone: form.phone,
          email: form.email,
          taxId: form.taxId,
          currencySymbol: form.currencySymbol,
          currencyCode: form.currencyCode,
          invoicePrefix: form.invoicePrefix,
          defaultTaxRate: form.defaultTaxRate,
          taxInclusive: form.taxInclusive,
          receiptFooter: form.receiptFooter,
          printerPaperWidthMm: form.printerPaperWidthMm,
          printerConnectionType: form.printerConnectionType,
          printerTarget: form.printerTarget,
          autoPrintReceipt: form.autoPrintReceipt,
          openCashDrawer: form.openCashDrawer,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "error", message: data.error ?? "Failed to save settings." });
        return;
      }
      setBanner({ type: "success", message: "Shop and printer settings saved." });
      router.refresh();
    } catch {
      setBanner({ type: "error", message: "Network error while saving settings." });
    } finally {
      setSaving(false);
    }
  }

  async function handleTestPrint() {
    setBanner(null);

    if (form.printerConnectionType === PrinterConnectionType.LAN_TCP) {
      setTestingPrint(true);
      try {
        const res = await fetch("/api/print/receipt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ testMode: true }),
        });
        const data = (await res.json().catch(() => ({}))) as { target?: string; error?: string };
        if (!res.ok) {
          setBanner({
            type: "error",
            message:
              data.error ?? "Save Settings first, then tap Test Printer.",
          });
          return;
        }
        setBanner({
          type: "success",
          message: `Test receipt sent to printer (${data.target ?? "LAN"}).`,
        });
      } catch {
        setBanner({ type: "error", message: "Network error while sending test print." });
      } finally {
        setTestingPrint(false);
      }
      return;
    }

    if (form.printerConnectionType === PrinterConnectionType.USB_RAW) {
      try {
        const bytes = buildReceiptEscPos(
          {
            shopName: form.shopName,
            address: form.address || null,
            phone: form.phone || null,
            taxId: form.taxId || null,
            currencySymbol: form.currencySymbol,
            taxInclusive: form.taxInclusive,
            receiptFooter: form.receiptFooter,
            printerPaperWidthMm: form.printerPaperWidthMm,
          },
          {
            invoiceNumber: "TEST-PRINT",
            customerName: "Printer Check",
            soldAt: new Date().toISOString(),
            subtotal: "50.00",
            discountAmount: "0.00",
            taxAmount: "0.00",
            totalAmount: "50.00",
            paidAmount: "50.00",
            changeGiven: "0.00",
            items: [
              {
                productNameSnap: "Sample Mint Mojito",
                quantity: 1,
                unitPrice: "50.00",
                lineTotal: "50.00",
              },
            ],
            payments: [{ method: "CASH", amount: "50.00" }],
          },
          { openCashDrawer: form.openCashDrawer }
        );
        window.location.href = `rawbt:base64,${uint8ToBase64(bytes)}`;
        setBanner({ type: "success", message: "Sent test receipt to RawBT." });
      } catch {
        setBanner({ type: "error", message: "Could not launch RawBT on this device." });
      }
      return;
    }

    setBanner({
      type: "success",
      message: "Browser Print mode active — receipts open your tablet's print dialog.",
    });
  }

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBanner(null);
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append("logo", file);
      const res = await fetch("/api/settings/logo", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as { logoUrl?: string; error?: string };
      if (!res.ok || !data.logoUrl) {
        setBanner({ type: "error", message: data.error ?? "Failed to upload logo." });
        return;
      }
      setForm((prev) => ({ ...prev, logoUrl: data.logoUrl ?? null }));
      setBanner({ type: "success", message: "Shop logo updated." });
      router.refresh();
    } catch {
      setBanner({ type: "error", message: "Network error while uploading logo." });
    } finally {
      setUploadingLogo(false);
      e.target.value = "";
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordBanner(null);

    if (newPassword.length < 8) {
      setPasswordBanner({
        type: "error",
        message: "New password must be at least 8 characters.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordBanner({
        type: "error",
        message: "New password and confirmation do not match.",
      });
      return;
    }

    setChangingPassword(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setPasswordBanner({
          type: "error",
          message: data.error ?? "Failed to update password.",
        });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordBanner({
        type: "success",
        message: "Password updated and other devices signed out.",
      });
    } catch {
      setPasswordBanner({
        type: "error",
        message: "Network error while updating password.",
      });
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <div className="space-y-6 pb-6">
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Shop &amp; Printer Settings</h1>
          <p className="text-sm text-muted-foreground">
            Update receipt header, tax, bill prefix, and thermal printer options from your tablet.
          </p>
        </div>
        <Button type="submit" className="h-11 px-5" disabled={saving}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Save Settings
            </>
          )}
        </Button>
      </div>

      {banner && <StatusBanner type={banner.type} message={banner.message} />}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Shop Profile & Logo */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Store className="h-4 w-4" />
              Shop Profile
            </CardTitle>
            <CardDescription>Printed at the top of every customer bill and salary slip.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted">
                {form.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.logoUrl}
                    alt={form.shopName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Store className="h-7 w-7 text-muted-foreground" />
                )}
              </div>
              {canUploadLogo && (
                <div>
                  <Label
                    htmlFor="shop-logo-upload"
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3.5 text-sm font-medium shadow-xs hover:bg-accent"
                  >
                    <Upload className="h-4 w-4" />
                    {uploadingLogo ? "Uploading..." : "Upload Logo"}
                  </Label>
                  <input
                    id="shop-logo-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handleLogoUpload}
                    disabled={uploadingLogo}
                  />
                  <p className="mt-1 text-xs text-muted-foreground">PNG, JPG, or WebP (max 500 KB)</p>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-shopName">Shop Name</Label>
              <Input
                id="set-shopName"
                className="h-11"
                value={form.shopName}
                onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="set-phone">Phone</Label>
                <Input
                  id="set-phone"
                  type="tel"
                  inputMode="tel"
                  className="h-11"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-taxId">GST / Tax ID (Optional)</Label>
                <Input
                  id="set-taxId"
                  className="h-11"
                  value={form.taxId}
                  onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-email">Email (Optional)</Label>
              <Input
                id="set-email"
                type="email"
                className="h-11"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-address">Address (Optional)</Label>
              <Textarea
                id="set-address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          {/* Billing & Tax */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Receipt className="h-4 w-4" />
                Billing &amp; Tax
              </CardTitle>
              <CardDescription>Invoice numbering, currency, and tax calculation defaults.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="set-currencySymbol">Symbol</Label>
                  <Input
                    id="set-currencySymbol"
                    className="h-11"
                    value={form.currencySymbol}
                    onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-currencyCode">Code</Label>
                  <Input
                    id="set-currencyCode"
                    className="h-11 uppercase"
                    value={form.currencyCode}
                    onChange={(e) => setForm({ ...form, currencyCode: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-invoicePrefix">Bill Prefix</Label>
                  <Input
                    id="set-invoicePrefix"
                    className="h-11 uppercase"
                    value={form.invoicePrefix}
                    onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="set-taxRate">Default Tax %</Label>
                  <Input
                    id="set-taxRate"
                    inputMode="decimal"
                    className="h-11"
                    value={form.defaultTaxRate}
                    onChange={(e) => setForm({ ...form, defaultTaxRate: e.target.value })}
                    required
                  />
                </div>
                <div className="flex items-end pb-2.5">
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-5 w-5 rounded border-input"
                      checked={form.taxInclusive}
                      onChange={(e) => setForm({ ...form, taxInclusive: e.target.checked })}
                    />
                    Prices include tax (MRP)
                  </label>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-footer">Receipt Footer Message</Label>
                <Input
                  id="set-footer"
                  className="h-11"
                  value={form.receiptFooter}
                  onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>

          {/* Thermal Printer */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Printer className="h-4 w-4" />
                Thermal Printer
              </CardTitle>
              <CardDescription>Configure receipt roll size and printing behavior.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="set-paperWidth">Paper Width</Label>
                  <Select
                    id="set-paperWidth"
                    className="h-11"
                    value={String(form.printerPaperWidthMm)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        printerPaperWidthMm: e.target.value === "58" ? 58 : 80,
                      })
                    }
                  >
                    <option value="58">58mm (Compact Roll)</option>
                    <option value="80">80mm (Standard Roll)</option>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="set-connType">Connection Type</Label>
                  <Select
                    id="set-connType"
                    className="h-11"
                    value={form.printerConnectionType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        printerConnectionType: e.target.value as PrinterConnectionType,
                      })
                    }
                  >
                    <option value={PrinterConnectionType.WINDOWS_SPOOLER}>Windows / OS Print</option>
                    <option value={PrinterConnectionType.LAN_TCP}>Wi-Fi / LAN (TCP)</option>
                    <option value={PrinterConnectionType.USB_RAW}>Bluetooth / USB RawBT (Android)</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-printerTarget">Printer Name / IP Address (Optional)</Label>
                <Input
                  id="set-printerTarget"
                  className="h-11"
                  placeholder="e.g. 192.168.1.50:9100 or POS-80"
                  value={form.printerTarget}
                  onChange={(e) => setForm({ ...form, printerTarget: e.target.value })}
                />
              </div>

              <div className="flex flex-wrap gap-6 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-5 w-5 rounded border-input"
                    checked={form.autoPrintReceipt}
                    onChange={(e) =>
                      setForm({ ...form, autoPrintReceipt: e.target.checked })
                    }
                  />
                  Auto-print receipt after checkout
                </label>

                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-5 w-5 rounded border-input"
                    checked={form.openCashDrawer}
                    onChange={(e) =>
                      setForm({ ...form, openCashDrawer: e.target.checked })
                    }
                  />
                  Trigger cash drawer
                </label>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">
                  Save changes first before testing a Wi-Fi / LAN printer IP.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 shrink-0"
                  disabled={testingPrint}
                  onClick={() => void handleTestPrint()}
                >
                  {testingPrint ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Testing...
                    </>
                  ) : (
                    <>
                      <Printer className="h-4 w-4" />
                      Test Printer
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </form>

      {/* Account Password Change */}
      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound className="h-4 w-4" />
            Change Login Password
          </CardTitle>
          <CardDescription>
            Update the seeded password before or right after deploying online. Other devices will be signed out automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            {passwordBanner && (
              <StatusBanner type={passwordBanner.type} message={passwordBanner.message} />
            )}

            <div className="space-y-1.5">
              <Label htmlFor="pw-current">Current Password</Label>
              <Input
                id="pw-current"
                type="password"
                autoComplete="current-password"
                className="h-11"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="pw-new">New Password</Label>
                <Input
                  id="pw-new"
                  type="password"
                  autoComplete="new-password"
                  className="h-11"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pw-confirm">Confirm New Password</Label>
                <Input
                  id="pw-confirm"
                  type="password"
                  autoComplete="new-password"
                  className="h-11"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <Button type="submit" variant="outline" className="h-11" disabled={changingPassword}>
              {changingPassword ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                "Update Password"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
