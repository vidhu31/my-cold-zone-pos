import { RoleName } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SettingsManager } from "@/components/settings/settings-manager";

export default async function SettingsPage() {
  const user = await requireUser([RoleName.ADMIN, RoleName.MANAGER]);

  const settings = await prisma.shopSettings.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });

  return (
    <SettingsManager
      canUploadLogo={user.role === RoleName.ADMIN}
      initial={{
        shopName: settings.shopName,
        address: settings.address ?? "",
        phone: settings.phone ?? "",
        email: settings.email ?? "",
        taxId: settings.taxId ?? "",
        logoUrl: settings.logoUrl,
        currencySymbol: settings.currencySymbol,
        currencyCode: settings.currencyCode,
        invoicePrefix: settings.invoicePrefix,
        defaultTaxRate: settings.defaultTaxRate.toFixed(2),
        taxInclusive: settings.taxInclusive,
        receiptFooter: settings.receiptFooter,
        printerPaperWidthMm: settings.printerPaperWidthMm === 58 ? 58 : 80,
        printerConnectionType: settings.printerConnectionType,
        printerTarget: settings.printerTarget ?? "",
        autoPrintReceipt: settings.autoPrintReceipt,
        openCashDrawer: settings.openCashDrawer,
      }}
    />
  );
}
