import { NextResponse } from "next/server";
import { Prisma, RoleName, StockMovementType } from "@prisma/client";
import { getRequestIp, requireApiUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { ingredientSchema } from "@/lib/validations/ingredients";

export async function GET() {
  const auth = await requireApiUser();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const ingredients = await prisma.ingredient.findMany({
    orderBy: [{ isActive: "desc" }, { category: "asc" }, { name: "asc" }],
  });

  return NextResponse.json({ ingredients });
}

export async function POST(request: Request) {
  const auth = await requireApiUser([RoleName.ADMIN, RoleName.MANAGER]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = ingredientSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid ingredient input." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const existing = await prisma.ingredient.findFirst({
      where: { name: { equals: d.name, mode: "insensitive" } },
    });
    if (existing) {
      return NextResponse.json(
        { error: "An ingredient with that name already exists in Stock." },
        { status: 409 }
      );
    }

    const openingQty = new Prisma.Decimal(d.stockQty);

    const ingredient = await prisma.$transaction(async (tx) => {
      const created = await tx.ingredient.create({
        data: {
          name: d.name,
          category: d.category,
          unitName: d.unitName,
          purchasePrice: d.purchasePrice,
          stockQty: openingQty,
          minStockLevel: d.minStockLevel,
          expiryDate: d.expiryDate ? new Date(d.expiryDate) : null,
          notes: d.notes || null,
          isActive: d.isActive,
        },
      });

      if (openingQty.gt(0)) {
        await tx.ingredientMovement.create({
          data: {
            ingredientId: created.id,
            type: StockMovementType.ADJUSTMENT_IN,
            quantityDelta: openingQty,
            balanceAfter: openingQty,
            reason: "Opening ingredient stock",
            createdById: auth.user.id,
          },
        });
      }

      return created;
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "INGREDIENT_CREATE",
      entityType: "Ingredient",
      entityId: ingredient.id,
      details: { name: ingredient.name, category: ingredient.category },
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({ ingredient }, { status: 201 });
  } catch (error) {
    console.error("Create ingredient error:", error);
    return NextResponse.json({ error: "Failed to add stock item." }, { status: 500 });
  }
}
