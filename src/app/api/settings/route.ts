import { NextResponse } from "next/server";
import { RoleName } from "@prisma/client";
import { getRequestIp, requireApiUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { shopSettingsSchema } from "@/lib/validations/settings";

export async function GET() {
  const auth = await requireApiUser();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const settings = await prisma.shopSettings.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });

  return NextResponse.json({ settings });
}

export async function PUT(request: Request) {
  const auth = await requireApiUser([RoleName.ADMIN, RoleName.MANAGER]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = shopSettingsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings input." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const settings = await prisma.shopSettings.upsert({
      where: { id: "default" },
      update: {
        shopName: d.shopName,
        address: d.address || null,
        phone: d.phone || null,
        email: d.email || null,
        taxId: d.taxId || null,
        currencySymbol: d.currencySymbol,
        currencyCode: d.currencyCode.toUpperCase(),
        invoicePrefix: d.invoicePrefix.toUpperCase(),
        defaultTaxRate: d.defaultTaxRate,
        taxInclusive: d.taxInclusive,
        receiptFooter: d.receiptFooter,
        printerPaperWidthMm: d.printerPaperWidthMm,
        printerConnectionType: d.printerConnectionType,
        printerTarget: d.printerTarget || null,
        autoPrintReceipt: d.autoPrintReceipt,
        openCashDrawer: d.openCashDrawer,
      },
      create: {
        id: "default",
        shopName: d.shopName,
        address: d.address || null,
        phone: d.phone || null,
        email: d.email || null,
        taxId: d.taxId || null,
        currencySymbol: d.currencySymbol,
        currencyCode: d.currencyCode.toUpperCase(),
        invoicePrefix: d.invoicePrefix.toUpperCase(),
        defaultTaxRate: d.defaultTaxRate,
        taxInclusive: d.taxInclusive,
        receiptFooter: d.receiptFooter,
        printerPaperWidthMm: d.printerPaperWidthMm,
        printerConnectionType: d.printerConnectionType,
        printerTarget: d.printerTarget || null,
        autoPrintReceipt: d.autoPrintReceipt,
        openCashDrawer: d.openCashDrawer,
      },
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "SETTINGS_UPDATE",
      entityType: "ShopSettings",
      entityId: "default",
      details: { shopName: d.shopName, printerPaperWidthMm: d.printerPaperWidthMm },
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({ settings });
  } catch (error) {
    console.error("Settings update error:", error);
    return NextResponse.json({ error: "Failed to save shop settings." }, { status: 500 });
  }
}
