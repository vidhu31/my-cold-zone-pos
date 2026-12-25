import { NextResponse } from "next/server";
import { RoleName, SaleStatus, StockMovementType } from "@prisma/client";
import { getRequestIp, requireApiUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { voidBillSchema } from "@/lib/validations/pos";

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
    const parsed = voidBillSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Void reason is required." },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findUnique({
        where: { id },
        include: {
          items: {
            include: { product: { select: { id: true, trackStock: true, stockQty: true } } },
          },
        },
      });

      if (!sale) {
        throw new Error("NOT_FOUND");
      }
      if (sale.status !== SaleStatus.PAID) {
        throw new Error("ALREADY_VOIDED");
      }

      for (const item of sale.items) {
        if (!item.product.trackStock) continue;

        const restored = await tx.product.update({
          where: { id: item.productId },
          data: { stockQty: { increment: item.quantity } },
        });

        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: StockMovementType.SALE_VOID,
            quantityDelta: item.quantity,
            balanceAfter: restored.stockQty,
            referenceType: "SALE_VOID",
            referenceId: sale.id,
            reason: `Voided ${sale.invoiceNumber}: ${parsed.data.reason}`,
            createdById: auth.user.id,
          },
        });
      }

      return tx.sale.update({
        where: { id: sale.id },
        data: {
          status: SaleStatus.VOIDED,
          voidReason: parsed.data.reason,
        },
      });
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "SALE_VOID",
      entityType: "Sale",
      entityId: id,
      details: { invoiceNumber: updated.invoiceNumber, reason: parsed.data.reason },
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({ sale: updated });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "NOT_FOUND") {
        return NextResponse.json({ error: "Bill not found." }, { status: 404 });
      }
      if (error.message === "ALREADY_VOIDED") {
        return NextResponse.json({ error: "This bill is already cancelled." }, { status: 400 });
      }
    }
    console.error("Void bill error:", error);
    return NextResponse.json({ error: "Failed to void bill." }, { status: 500 });
  }
}
