import { NextResponse } from "next/server";
import { RoleName, StockMovementType } from "@prisma/client";
import { getRequestIp, requireApiUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { stockAdjustmentSchema } from "@/lib/validations/inventory";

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
    const parsed = stockAdjustmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid stock adjustment." },
        { status: 400 }
      );
    }

    const { type, quantity, reason } = parsed.data;
    const isInbound = type === StockMovementType.ADJUSTMENT_IN;
    const delta = isInbound ? quantity : -quantity;

    const result = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id } });
      if (!product) {
        throw new Error("NOT_FOUND");
      }
      if (!product.trackStock) {
        throw new Error("NOT_TRACKED");
      }

      const nextQty = product.stockQty + delta;
      if (nextQty < 0) {
        throw new Error("INSUFFICIENT_STOCK");
      }

      const updated = await tx.product.update({
        where: { id },
        data: { stockQty: nextQty },
      });

      const movement = await tx.stockMovement.create({
        data: {
          productId: id,
          type,
          quantityDelta: delta,
          balanceAfter: nextQty,
          referenceType: "MANUAL",
          reason,
          createdById: auth.user.id,
        },
      });

      return { updated, movement };
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "STOCK_ADJUST",
      entityType: "Product",
      entityId: id,
      details: { type, delta, balanceAfter: result.updated.stockQty, reason },
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({
      stockQty: result.updated.stockQty,
      movement: result.movement,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "NOT_FOUND") {
        return NextResponse.json({ error: "Menu item not found." }, { status: 404 });
      }
      if (error.message === "NOT_TRACKED") {
        return NextResponse.json(
          { error: "Stock tracking is disabled for this made-to-order item." },
          { status: 400 }
        );
      }
      if (error.message === "INSUFFICIENT_STOCK") {
        return NextResponse.json(
          { error: "Cannot reduce stock below 0." },
          { status: 400 }
        );
      }
    }
    console.error("Stock adjust error:", error);
    return NextResponse.json({ error: "Failed to adjust stock." }, { status: 500 });
  }
}
