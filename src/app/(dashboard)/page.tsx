import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PosTerminal } from "@/components/pos/pos-terminal";

const CATEGORY_ORDER = [
  "Soda Pop",
  "Ice Slush",
  "Mojito",
  "Pulpy Soda",
  "Mocktails & Shots",
  "Milk Shake",
  "Special & Thick Shake",
  "Cold Coffee",
  "Waffles",
  "Hot Brownie",
  "Softy & Combos",
];

export default async function PosHomePage() {
  await requireUser();

  const [settings, categoriesRaw, products, ingredients] = await Promise.all([
    prisma.shopSettings.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
    }),
    prisma.category.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: [{ sellingPrice: "asc" }, { name: "asc" }],
      include: { category: { select: { name: true } } },
    }),
    prisma.ingredient.findMany({
      where: { isActive: true },
      orderBy: [{ category: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        unitName: true,
        stockQty: true,
        minStockLevel: true,
      },
    }),
  ]);

  const lowStockItems = ingredients
    .filter((i) => i.stockQty.lte(i.minStockLevel))
    .map((i) => ({
      id: i.id,
      name: i.name,
      unitName: i.unitName,
      stockQty: i.stockQty.toString(),
    }));

  const categories = [...categoriesRaw].sort((a, b) => {
    const idxA = CATEGORY_ORDER.indexOf(a.name);
    const idxB = CATEGORY_ORDER.indexOf(b.name);
    if (idxA === -1 && idxB === -1) return a.name.localeCompare(b.name);
    if (idxA === -1) return 1;
    if (idxB === -1) return -1;
    return idxA - idxB;
  });

  return (
    <PosTerminal
      shop={{
        shopName: settings.shopName,
        address: settings.address,
        phone: settings.phone,
        taxId: settings.taxId,
        currencySymbol: settings.currencySymbol,
        defaultTaxRate: settings.defaultTaxRate.toFixed(2),
        taxInclusive: settings.taxInclusive,
        receiptFooter: settings.receiptFooter,
        printerPaperWidthMm: settings.printerPaperWidthMm,
        printerConnectionType: settings.printerConnectionType,
        printerTarget: settings.printerTarget,
        openCashDrawer: settings.openCashDrawer,
        autoPrintReceipt: settings.autoPrintReceipt,
      }}
      categories={categories}
      lowStockItems={lowStockItems}
      products={products.map((p) => ({
        id: p.id,
        name: p.name,
        barcode: p.barcode,
        categoryId: p.categoryId,
        categoryName: p.category.name,
        unitName: p.unitName,
        sellingPrice: p.sellingPrice.toFixed(2),
        taxRate: p.taxRate ? p.taxRate.toFixed(2) : null,
        trackStock: p.trackStock,
        stockQty: p.stockQty,
      }))}
    />
  );
}
