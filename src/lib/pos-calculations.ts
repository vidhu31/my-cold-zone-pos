import { Prisma } from "@prisma/client";
import { toMoney } from "@/lib/money";

export interface PricedLineInput {
  quantity: number;
  unitPrice: Prisma.Decimal;
  taxRatePercent: Prisma.Decimal;
  taxInclusive: boolean;
}

export interface ComputedLine {
  lineGross: Prisma.Decimal;
  taxAmount: Prisma.Decimal;
  lineSubtotalExclTax: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
}

/**
 * Computes exact Decimal tax and line totals for both tax-inclusive (MRP)
 * and tax-exclusive pricing modes.
 */
export function computeSaleLine(input: PricedLineInput): ComputedLine {
  const qty = new Prisma.Decimal(input.quantity);
  const lineGross = toMoney(input.unitPrice.mul(qty));
  const rate = input.taxRatePercent;

  if (rate.lte(0)) {
    return {
      lineGross,
      taxAmount: new Prisma.Decimal(0),
      lineSubtotalExclTax: lineGross,
      lineTotal: lineGross,
    };
  }

  if (input.taxInclusive) {
    // tax = gross * rate / (100 + rate)
    const taxAmount = toMoney(lineGross.mul(rate).div(new Prisma.Decimal(100).add(rate)));
    const lineSubtotalExclTax = toMoney(lineGross.sub(taxAmount));
    return {
      lineGross,
      taxAmount,
      lineSubtotalExclTax,
      lineTotal: lineGross,
    };
  }

  const taxAmount = toMoney(lineGross.mul(rate).div(100));
  const lineTotal = toMoney(lineGross.add(taxAmount));
  return {
    lineGross,
    taxAmount,
    lineSubtotalExclTax: lineGross,
    lineTotal,
  };
}
