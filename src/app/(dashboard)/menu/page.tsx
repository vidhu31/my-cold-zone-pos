import { RoleName } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  MenuManager,
  type MenuCategoryDTO,
  type MenuProductDTO,
} from "@/components/menu/menu-manager";

export default async function MenuPage() {
  await requireUser([RoleName.ADMIN, RoleName.MANAGER]);

  const [settings, categoriesRaw, productsRaw] = await Promise.all([
    prisma.shopSettings.findUnique({
      where: { id: "default" },
      select: { currencySymbol: true },
    }),
    prisma.category.findMany({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      include: { _count: { select: { products: true } } },
    }),
    prisma.product.findMany({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      include: { category: { select: { name: true } } },
    }),
  ]);

  const categories: MenuCategoryDTO[] = categoriesRaw.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    isActive: c.isActive,
    productCount: c._count.products,
  }));

  const products: MenuProductDTO[] = productsRaw.map((p) => ({
    id: p.id,
    name: p.name,
    barcode: p.barcode,
    sku: p.sku,
    description: p.description,
    categoryId: p.categoryId,
    categoryName: p.category.name,
    unitName: p.unitName,
    purchaseUnit: p.purchaseUnit,
    unitsPerCase: p.unitsPerCase,
    purchasePrice: p.purchasePrice.toFixed(2),
    sellingPrice: p.sellingPrice.toFixed(2),
    taxRate: p.taxRate ? p.taxRate.toFixed(2) : null,
    trackStock: p.trackStock,
    stockQty: p.stockQty,
    minStockLevel: p.minStockLevel,
    isActive: p.isActive,
  }));

  return (
    <MenuManager
      currencySymbol={settings?.currencySymbol ?? "₹"}
      categories={categories}
      products={products}
    />
  );
}
