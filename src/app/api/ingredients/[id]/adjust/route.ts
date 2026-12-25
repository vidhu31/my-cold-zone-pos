import { NextResponse } from "next/server";
import { Prisma, RoleName, StockMovementType } from "@prisma/client";
import { getRequestIp, requireApiUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { ingredientAdjustSchema } from "@/lib/validations/ingredients";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser([RoleName.ADMIN, RoleName.MANAGER]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  try {
    const body = await request.json();
    const parsed = ingredientAdjustSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid stock update." },
        { status: 400 }
      );
    }

    const qty = new Prisma.Decimal(parsed.data.quantity);
    const isInbound = parsed.data.type === StockMovementType.ADJUSTMENT_IN;
    const delta = isInbound ? qty : qty.neg();

    const result = await prisma.$transaction(async (tx) => {
      const item = await tx.ingredient.findUnique({ where: { id } });
      if (!item) {
        throw new Error("NOT_FOUND");
      }

      const nextQty = item.stockQty.add(delta).toDecimalPlaces(2);
      if (nextQty.lt(0)) {
        throw new Error("INSUFFICIENT_STOCK");
      }

      const updated = await tx.ingredient.update({
        where: { id },
        data: { stockQty: nextQty },
      });

      const movement = await tx.ingredientMovement.create({
        data: {
          ingredientId: id,
          type: parsed.data.type,
          quantityDelta: delta,
          balanceAfter: nextQty,
          reason: parsed.data.reason,
          createdById: auth.user.id,
        },
      });

      return { updated, movement };
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "INGREDIENT_ADJUST",
      entityType: "Ingredient",
      entityId: id,
      details: {
        type: parsed.data.type,
        delta: delta.toString(),
        balanceAfter: result.updated.stockQty.toString(),
        reason: parsed.data.reason,
      },
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({
      stockQty: result.updated.stockQty.toString(),
      movement: result.movement,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "NOT_FOUND") {
        return NextResponse.json({ error: "Ingredient not found." }, { status: 404 });
      }
      if (error.message === "INSUFFICIENT_STOCK") {
        return NextResponse.json(
          { error: "Stock cannot go below 0." },
          { status: 400 }
        );
      }
    }
    console.error("Adjust ingredient error:", error);
    return NextResponse.json({ error: "Failed to update ingredient stock." }, { status: 500 });
  }
}
