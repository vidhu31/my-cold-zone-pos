import { StockMovementType } from "@prisma/client";
import { z } from "zod";

const moneyString = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid amount (e.g. 25 or 25.50).");

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters.").max(60),
  description: z.string().trim().max(200).optional().or(z.literal("")),
  isActive: z.boolean().optional(),
});

export const productSchema = z.object({
  name: z.string().trim().min(2, "Drink name must be at least 2 characters.").max(120),
  barcode: z.string().trim().max(64).optional().or(z.literal("")),
  sku: z.string().trim().max(64).optional().or(z.literal("")),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  categoryId: z.string().min(1, "Select a category."),
  unitName: z.string().trim().min(1).max(20).default("pcs"),
  purchaseUnit: z.string().trim().min(1).max(20).default("case"),
  unitsPerCase: z.coerce.number().int().min(1).max(10000).default(1),
  purchasePrice: moneyString,
  sellingPrice: moneyString,
  taxRate: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Enter valid tax %.")
    .optional()
    .or(z.literal("")),
  trackStock: z.boolean().default(true),
  stockQty: z.coerce.number().int().min(0).max(1000000).default(0),
  minStockLevel: z.coerce.number().int().min(0).max(100000).default(5),
  expiryDate: z.string().trim().optional().or(z.literal("")),
  isActive: z.boolean().default(true),
});

export const stockAdjustmentSchema = z.object({
  type: z.enum([
    StockMovementType.ADJUSTMENT_IN,
    StockMovementType.ADJUSTMENT_OUT,
    StockMovementType.DAMAGED,
    StockMovementType.EXPIRED,
  ]),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1.").max(100000),
  reason: z.string().trim().min(2, "Enter a short reason.").max(200),
});
