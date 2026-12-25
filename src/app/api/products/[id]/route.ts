import { NextResponse } from "next/server";
import { RoleName } from "@prisma/client";
import { getRequestIp, requireApiUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { productSchema } from "@/lib/validations/inventory";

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
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid product data." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const barcode = d.barcode || null;
    const sku = d.sku || null;

    if (barcode) {
      const conflict = await prisma.product.findFirst({
        where: { barcode, id: { not: id } },
      });
      if (conflict) {
        return NextResponse.json(
          { error: "Barcode already exists on another item." },
          { status: 409 }
        );
      }
    }

    const product = await prisma.product.update({
      where: { id },
      data: {
        name: d.name,
        barcode,
        sku,
        description: d.description || null,
        categoryId: d.categoryId,
        unitName: d.unitName,
        purchaseUnit: d.purchaseUnit,
        unitsPerCase: d.unitsPerCase,
        purchasePrice: d.purchasePrice,
        sellingPrice: d.sellingPrice,
        taxRate: d.taxRate || null,
        trackStock: d.trackStock,
        minStockLevel: d.minStockLevel,
        expiryDate: d.expiryDate ? new Date(d.expiryDate) : null,
        isActive: d.isActive,
      },
      include: { category: { select: { id: true, name: true } } },
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "PRODUCT_UPDATE",
      entityType: "Product",
      entityId: product.id,
      details: { name: product.name, sellingPrice: d.sellingPrice },
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({ product });
  } catch (error) {
    console.error("Update product error:", error);
    return NextResponse.json({ error: "Failed to update menu item." }, { status: 500 });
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
    const [saleRefs, purchaseRefs] = await Promise.all([
      prisma.saleItem.count({ where: { productId: id } }),
      prisma.purchaseItem.count({ where: { productId: id } }),
    ]);

    if (saleRefs > 0 || purchaseRefs > 0) {
      // Preserve historical invoices by archiving instead of hard delete
      await prisma.product.update({
        where: { id },
        data: { isActive: false },
      });
      await recordAuditLog({
        userId: auth.user.id,
        action: "PRODUCT_ARCHIVE",
        entityType: "Product",
        entityId: id,
        ipAddress: await getRequestIp(),
      });
      return NextResponse.json({ archived: true });
    }

    await prisma.$transaction(async (tx) => {
      await tx.stockMovement.deleteMany({ where: { productId: id } });
      await tx.product.delete({ where: { id } });
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "PRODUCT_DELETE",
      entityType: "Product",
      entityId: id,
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Delete product error:", error);
    return NextResponse.json({ error: "Failed to remove menu item." }, { status: 500 });
  }
}
