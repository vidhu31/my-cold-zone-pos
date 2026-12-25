import { NextResponse } from "next/server";
import { PaymentMethod, Prisma, SaleStatus, StockMovementType } from "@prisma/client";
import { getRequestIp, requireApiUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { toMoney } from "@/lib/money";
import { computeSaleLine } from "@/lib/pos-calculations";
import { checkoutSchema } from "@/lib/validations/pos";

function formatDateStamp(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}${mm}${dd}`;
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid bill data." },
        { status: 400 }
      );
    }

    const input = parsed.data;

    // 1. Idempotency check: prevent duplicate invoices on double-tap or retry
    const existingSale = await prisma.sale.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: { items: true, payments: true },
    });
    if (existingSale) {
      return NextResponse.json({ sale: existingSale, duplicate: true });
    }

    // Merge duplicate product rows in case client sent same product twice
    const mergedQuantities = new Map<string, number>();
    for (const item of input.items) {
      mergedQuantities.set(
        item.productId,
        (mergedQuantities.get(item.productId) ?? 0) + item.quantity
      );
    }
    const productIds = Array.from(mergedQuantities.keys());

    const sale = await prisma.$transaction(async (tx) => {
      const settings = await tx.shopSettings.upsert({
        where: { id: "default" },
        update: {},
        create: { id: "default" },
      });

      const products = await tx.product.findMany({
        where: { id: { in: productIds }, isActive: true },
      });
      if (products.length !== productIds.length) {
        throw new Error("PRODUCT_NOT_FOUND");
      }

      const productById = new Map(products.map((p) => [p.id, p]));

      let subtotal = new Prisma.Decimal(0);
      let totalTax = new Prisma.Decimal(0);
      let grossBeforeDiscount = new Prisma.Decimal(0);

      const preparedItems: Array<{
        productId: string;
        productNameSnap: string;
        quantity: number;
        unitPrice: Prisma.Decimal;
        costPriceSnap: Prisma.Decimal;
        taxRateSnap: Prisma.Decimal;
        taxAmount: Prisma.Decimal;
        lineTotal: Prisma.Decimal;
        trackStock: boolean;
        currentStock: number;
      }> = [];

      for (const productId of productIds) {
        const product = productById.get(productId)!;
        const quantity = mergedQuantities.get(productId)!;

        if (product.trackStock && product.stockQty < quantity) {
          throw new Error(`INSUFFICIENT_STOCK:${product.name}:${product.stockQty}`);
        }

        const taxRateSnap = product.taxRate ?? settings.defaultTaxRate;
        const computed = computeSaleLine({
          quantity,
          unitPrice: product.sellingPrice,
          taxRatePercent: taxRateSnap,
          taxInclusive: settings.taxInclusive,
        });

        subtotal = toMoney(subtotal.add(computed.lineSubtotalExclTax));
        totalTax = toMoney(totalTax.add(computed.taxAmount));
        grossBeforeDiscount = toMoney(grossBeforeDiscount.add(computed.lineTotal));

        preparedItems.push({
          productId: product.id,
          productNameSnap: product.name,
          quantity,
          unitPrice: product.sellingPrice,
          costPriceSnap: product.purchasePrice,
          taxRateSnap,
          taxAmount: computed.taxAmount,
          lineTotal: computed.lineTotal,
          trackStock: product.trackStock,
          currentStock: product.stockQty,
        });
      }

      const discountAmount = toMoney(input.discountAmount);
      if (discountAmount.gt(grossBeforeDiscount)) {
        throw new Error("DISCOUNT_EXCEEDS_TOTAL");
      }

      const totalAmount = toMoney(grossBeforeDiscount.sub(discountAmount));

      // Verify payments cover totalAmount before marking PAID
      let paidAmount = new Prisma.Decimal(0);
      let nonCashAmount = new Prisma.Decimal(0);

      for (const p of input.payments) {
        const amt = toMoney(p.amount);
        if (amt.lte(0)) {
          throw new Error("INVALID_PAYMENT_AMOUNT");
        }
        paidAmount = toMoney(paidAmount.add(amt));
        if (p.method !== PaymentMethod.CASH) {
          nonCashAmount = toMoney(nonCashAmount.add(amt));
        }
      }

      if (paidAmount.lt(totalAmount)) {
        throw new Error("PAYMENT_UNDERPAID");
      }
      if (nonCashAmount.gt(totalAmount)) {
        throw new Error("NON_CASH_OVERPAID");
      }

      const changeGiven = toMoney(paidAmount.sub(totalAmount));

      // Generate today's sequential invoice number using sale timestamp
      const now = new Date();
      let soldAt = now;
      if (input.isOfflineSync && input.clientSoldAt) {
        const parsedClientDate = new Date(input.clientSoldAt);
        const maxFutureMs = now.getTime() + 60 * 60 * 1000;
        if (
          !Number.isNaN(parsedClientDate.getTime()) &&
          parsedClientDate.getTime() <= maxFutureMs
        ) {
          soldAt = parsedClientDate;
        }
      }

      const dayStart = new Date(soldAt.getFullYear(), soldAt.getMonth(), soldAt.getDate(), 0, 0, 0, 0);
      const dayEnd = new Date(soldAt.getFullYear(), soldAt.getMonth(), soldAt.getDate(), 23, 59, 59, 999);
      const todayCount = await tx.sale.count({
        where: { soldAt: { gte: dayStart, lte: dayEnd } },
      });

      const prefix = `${settings.invoicePrefix}-${input.terminalCode}-${formatDateStamp(soldAt)}`;
      let invoiceNumber = `${prefix}-${String(todayCount + 1).padStart(4, "0")}`;
      const collision = await tx.sale.findUnique({ where: { invoiceNumber } });
      if (collision) {
        invoiceNumber = `${prefix}-${Date.now().toString().slice(-6)}`;
      }

      // 2. Create Sale in PENDING first, record payments, then finalize as PAID
      const createdSale = await tx.sale.create({
        data: {
          invoiceNumber,
          idempotencyKey: input.idempotencyKey,
          terminalCode: input.terminalCode,
          customerName: input.customerName || null,
          cashierId: auth.user.id,
          status: SaleStatus.PENDING,
          subtotal,
          discountAmount,
          taxAmount: totalTax,
          totalAmount,
          paidAmount,
          changeGiven,
          isOfflineSync: Boolean(input.isOfflineSync),
          soldAt,
          syncedAt: input.isOfflineSync ? now : null,
          items: {
            create: preparedItems.map((item) => ({
              productId: item.productId,
              productNameSnap: item.productNameSnap,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              costPriceSnap: item.costPriceSnap,
              taxRateSnap: item.taxRateSnap,
              taxAmount: item.taxAmount,
              lineTotal: item.lineTotal,
            })),
          },
          payments: {
            create: input.payments.map((p) => ({
              method: p.method,
              amount: toMoney(p.amount),
              reference: p.reference || null,
            })),
          },
        },
        include: { items: true, payments: true },
      });

      // 3. Deduct tracked stock atomically and log StockMovements
      for (const item of preparedItems) {
        if (!item.trackStock) continue;

        const updatedProduct = await tx.product.updateMany({
          where: { id: item.productId, stockQty: { gte: item.quantity } },
          data: { stockQty: { decrement: item.quantity } },
        });

        if (updatedProduct.count === 0) {
          throw new Error(`INSUFFICIENT_STOCK:${item.productNameSnap}:0`);
        }

        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: StockMovementType.SALE,
            quantityDelta: -item.quantity,
            balanceAfter: item.currentStock - item.quantity,
            referenceType: "SALE",
            referenceId: createdSale.id,
            reason: `Bill ${createdSale.invoiceNumber}`,
            createdById: auth.user.id,
          },
        });
      }

      // 4. Mark PAID only after payments and stock updates succeed
      return tx.sale.update({
        where: { id: createdSale.id },
        data: { status: SaleStatus.PAID },
        include: { items: true, payments: true },
      });
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "SALE_CREATE",
      entityType: "Sale",
      entityId: sale.id,
      details: {
        invoiceNumber: sale.invoiceNumber,
        totalAmount: sale.totalAmount.toString(),
      },
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({ sale }, { status: 201 });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "PRODUCT_NOT_FOUND") {
        return NextResponse.json(
          { error: "One or more selected drinks are unavailable." },
          { status: 400 }
        );
      }
      if (error.message.startsWith("INSUFFICIENT_STOCK:")) {
        const [, name, remaining] = error.message.split(":");
        return NextResponse.json(
          { error: `Not enough stock for ${name} (${remaining} left).` },
          { status: 400 }
        );
      }
      if (error.message === "DISCOUNT_EXCEEDS_TOTAL") {
        return NextResponse.json(
          { error: "Discount cannot exceed bill total." },
          { status: 400 }
        );
      }
      if (error.message === "PAYMENT_UNDERPAID") {
        return NextResponse.json(
          { error: "Payment amount is less than the bill total." },
          { status: 400 }
        );
      }
      if (error.message === "NON_CASH_OVERPAID") {
        return NextResponse.json(
          { error: "UPI/Card payment cannot exceed the bill total." },
          { status: 400 }
        );
      }
      if (error.message === "INVALID_PAYMENT_AMOUNT") {
        return NextResponse.json(
          { error: "Payment amount must be greater than zero." },
          { status: 400 }
        );
      }
    }

    console.error("POS checkout error:", error);
    return NextResponse.json({ error: "Failed to complete bill." }, { status: 500 });
  }
}
