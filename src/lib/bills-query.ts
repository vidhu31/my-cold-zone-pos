import { PaymentMethod, Prisma, SaleStatus } from "@prisma/client";
import { prisma } from "@/lib/db";

export interface SerializedBill {
  id: string;
  invoiceNumber: string;
  customerName: string | null;
  soldAt: string;
  status: SaleStatus;
  voidReason: string | null;
  subtotal: string;
  discountAmount: string;
  taxAmount: string;
  totalAmount: string;
  paidAmount: string;
  changeGiven: string;
  items: Array<{
    id: string;
    productNameSnap: string;
    quantity: number;
    unitPrice: string;
    lineTotal: string;
  }>;
  payments: Array<{
    id: string;
    method: string;
    amount: string;
  }>;
}

export interface DayBillsSummary {
  paidCount: number;
  totalSales: string;
  cashTotal: string;
  upiTotal: string;
  cardTotal: string;
}

/**
 * Fetches all bills for a given YYYY-MM-DD local day and computes accurate Decimal
 * all-day payment totals across Cash, UPI, and Card.
 */
export async function getDayBillsReport(dateParam?: string | null): Promise<{
  date: string;
  summary: DayBillsSummary;
  sales: SerializedBill[];
}> {
  const target = dateParam ? new Date(`${dateParam}T00:00:00`) : new Date();
  const validTarget = Number.isNaN(target.getTime()) ? new Date() : target;

  const yyyy = validTarget.getFullYear();
  const mm = String(validTarget.getMonth() + 1).padStart(2, "0");
  const dd = String(validTarget.getDate()).padStart(2, "0");
  const date = `${yyyy}-${mm}-${dd}`;

  const dayStart = new Date(yyyy, validTarget.getMonth(), validTarget.getDate(), 0, 0, 0, 0);
  const dayEnd = new Date(yyyy, validTarget.getMonth(), validTarget.getDate(), 23, 59, 59, 999);

  const salesRaw = await prisma.sale.findMany({
    where: { soldAt: { gte: dayStart, lte: dayEnd } },
    orderBy: { soldAt: "desc" },
    include: { items: true, payments: true },
  });

  let totalSales = new Prisma.Decimal(0);
  let cashTotal = new Prisma.Decimal(0);
  let upiTotal = new Prisma.Decimal(0);
  let cardTotal = new Prisma.Decimal(0);
  let paidCount = 0;

  for (const s of salesRaw) {
    if (s.status !== SaleStatus.PAID) continue;
    paidCount += 1;
    totalSales = totalSales.add(s.totalAmount);

    let remainingChange = s.changeGiven.gt(0) ? s.changeGiven : new Prisma.Decimal(0);

    for (const p of s.payments) {
      if (p.method === PaymentMethod.CASH) {
        const appliedChange = Prisma.Decimal.min(p.amount, remainingChange);
        cashTotal = cashTotal.add(p.amount.sub(appliedChange));
        remainingChange = remainingChange.sub(appliedChange);
      } else if (p.method === PaymentMethod.UPI) {
        upiTotal = upiTotal.add(p.amount);
      } else if (p.method === PaymentMethod.CARD) {
        cardTotal = cardTotal.add(p.amount);
      }
    }
  }

  const sales: SerializedBill[] = salesRaw.map((s) => ({
    id: s.id,
    invoiceNumber: s.invoiceNumber,
    customerName: s.customerName,
    soldAt: s.soldAt.toISOString(),
    status: s.status,
    voidReason: s.voidReason,
    subtotal: s.subtotal.toFixed(2),
    discountAmount: s.discountAmount.toFixed(2),
    taxAmount: s.taxAmount.toFixed(2),
    totalAmount: s.totalAmount.toFixed(2),
    paidAmount: s.paidAmount.toFixed(2),
    changeGiven: s.changeGiven.toFixed(2),
    items: s.items.map((i) => ({
      id: i.id,
      productNameSnap: i.productNameSnap,
      quantity: i.quantity,
      unitPrice: i.unitPrice.toFixed(2),
      lineTotal: i.lineTotal.toFixed(2),
    })),
    payments: s.payments.map((p) => ({
      id: p.id,
      method: p.method,
      amount: p.amount.toFixed(2),
    })),
  }));

  return {
    date,
    summary: {
      paidCount,
      totalSales: totalSales.toFixed(2),
      cashTotal: cashTotal.toFixed(2),
      upiTotal: upiTotal.toFixed(2),
      cardTotal: cardTotal.toFixed(2),
    },
    sales,
  };
}
