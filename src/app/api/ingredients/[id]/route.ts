import { NextResponse } from "next/server";
import { RoleName } from "@prisma/client";
import { getRequestIp, requireApiUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { ingredientSchema } from "@/lib/validations/ingredients";

export async function PUT(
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
    const parsed = ingredientSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid ingredient input." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const duplicate = await prisma.ingredient.findFirst({
      where: {
        id: { not: id },
        name: { equals: d.name, mode: "insensitive" },
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "Another stock item already has that name." },
        { status: 409 }
      );
    }

    const ingredient = await prisma.ingredient.update({
      where: { id },
      data: {
        name: d.name,
        category: d.category,
        unitName: d.unitName,
        purchasePrice: d.purchasePrice,
        minStockLevel: d.minStockLevel,
        expiryDate: d.expiryDate ? new Date(d.expiryDate) : null,
        notes: d.notes || null,
        isActive: d.isActive,
      },
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "INGREDIENT_UPDATE",
      entityType: "Ingredient",
      entityId: ingredient.id,
      details: { name: ingredient.name },
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({ ingredient });
  } catch (error) {
    console.error("Update ingredient error:", error);
    return NextResponse.json({ error: "Failed to update stock item." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser([RoleName.ADMIN, RoleName.MANAGER]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  try {
    await prisma.ingredient.delete({ where: { id } });

    await recordAuditLog({
      userId: auth.user.id,
      action: "INGREDIENT_DELETE",
      entityType: "Ingredient",
      entityId: id,
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Delete ingredient error:", error);
    return NextResponse.json({ error: "Failed to delete stock item." }, { status: 500 });
  }
}
