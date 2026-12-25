import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  IngredientStockManager,
  type IngredientDTO,
  type IngredientMovementDTO,
} from "@/components/stock/ingredient-stock-manager";

export default async function StockPage() {
  await requireUser();

  const [settings, ingredientsRaw, movementsRaw] = await Promise.all([
    prisma.shopSettings.findUnique({
      where: { id: "default" },
      select: { currencySymbol: true },
    }),
    prisma.ingredient.findMany({
      orderBy: [{ isActive: "desc" }, { category: "asc" }, { name: "asc" }],
    }),
    prisma.ingredientMovement.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { ingredient: { select: { name: true, unitName: true } } },
    }),
  ]);

  const ingredients: IngredientDTO[] = ingredientsRaw.map((i) => ({
    id: i.id,
    name: i.name,
    category: i.category,
    unitName: i.unitName,
    purchasePrice: i.purchasePrice.toFixed(2),
    stockQty: i.stockQty.toString(),
    minStockLevel: i.minStockLevel.toString(),
    expiryDate: i.expiryDate ? i.expiryDate.toISOString() : null,
    notes: i.notes,
    isActive: i.isActive,
  }));

  const movements: IngredientMovementDTO[] = movementsRaw.map((m) => ({
    id: m.id,
    ingredientName: m.ingredient.name,
    unitName: m.ingredient.unitName,
    type: m.type,
    quantityDelta: m.quantityDelta.toString(),
    balanceAfter: m.balanceAfter.toString(),
    reason: m.reason,
    createdAt: m.createdAt.toISOString(),
  }));

  return (
    <IngredientStockManager
      currencySymbol={settings?.currencySymbol ?? "₹"}
      ingredients={ingredients}
      movements={movements}
    />
  );
}
