import { NextResponse } from "next/server";
import { RoleName, StockMovementType } from "@prisma/client";
import { getRequestIp, requireApiUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { productSchema } from "@/lib/validations/inventory";

export async function GET() {
  const auth = await requireApiUser();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const products = await prisma.product.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: { category: { select: { id: true, name: true } } },
  });

  return NextResponse.json({ products });
}

export async function POST(request: Request) {
  const auth = await requireApiUser([RoleName.ADMIN, RoleName.MANAGER]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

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
      const existingBarcode = await prisma.product.findUnique({ where: { barcode } });
      if (existingBarcode) {
        return NextResponse.json({ error: "Barcode already exists on another item." }, { status: 409 });
      }
    }

    const initialStock = d.trackStock ? d.stockQty : 0;

    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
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
          stockQty: initialStock,
          minStockLevel: d.minStockLevel,
          expiryDate: d.expiryDate ? new Date(d.expiryDate) : null,
          isActive: d.isActive,
        },
        include: { category: { select: { id: true, name: true } } },
      });

      if (d.trackStock && initialStock > 0) {
        await tx.stockMovement.create({
          data: {
            productId: created.id,
            type: StockMovementType.ADJUSTMENT_IN,
            quantityDelta: initialStock,
            balanceAfter: initialStock,
            referenceType: "OPENING_STOCK",
            reason: "Initial opening stock",
            createdById: auth.user.id,
          },
        });
      }

      return created;
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "PRODUCT_CREATE",
      entityType: "Product",
      entityId: product.id,
      details: { name: product.name, sellingPrice: d.sellingPrice, trackStock: d.trackStock },
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    console.error("Create product error:", error);
    return NextResponse.json({ error: "Failed to add menu item." }, { status: 500 });
  }
}
