import { Prisma } from "@prisma/client";

/**
 * Converts a numeric/string/Decimal monetary value into a Prisma.Decimal
 * rounded to 2 decimal places without using floating-point arithmetic.
 */
export function toMoney(value: Prisma.Decimal.Value): Prisma.Decimal {
  return new Prisma.Decimal(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

/**
 * Formats a Decimal or numeric string with the shop's currency symbol.
 */
export function formatMoney(
  value: Prisma.Decimal.Value,
  currencySymbol = "₹"
): string {
  const normalized = toMoney(value);
  return `${currencySymbol}${normalized.toFixed(2)}`;
}
