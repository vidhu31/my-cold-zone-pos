import { requireUser } from "@/lib/auth";
import { getDayBillsReport } from "@/lib/bills-query";
import { prisma } from "@/lib/db";
import { BillHistory } from "@/components/bills/bill-history";

export default async function BillsPage() {
  await requireUser();

  const [settings, report] = await Promise.all([
    prisma.shopSettings.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
    }),
    getDayBillsReport(),
  ]);

  return (
    <BillHistory
      shop={{
        shopName: settings.shopName,
        address: settings.address,
        phone: settings.phone,
        taxId: settings.taxId,
        currencySymbol: settings.currencySymbol,
        taxInclusive: settings.taxInclusive,
        receiptFooter: settings.receiptFooter,
        printerPaperWidthMm: settings.printerPaperWidthMm,
        printerConnectionType: settings.printerConnectionType,
        printerTarget: settings.printerTarget,
        openCashDrawer: settings.openCashDrawer,
      }}
      initialDate={report.date}
      initialSummary={report.summary}
      initialSales={report.sales}
    />
  );
}
