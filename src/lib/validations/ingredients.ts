import { StockMovementType } from "@prisma/client";
import { z } from "zod";

const decimalString = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid number (e.g. 5 or 2.50).");

export const ingredientSchema = z.object({
  name: z.string().trim().min(2, "Ingredient name must be at least 2 characters.").max(120),
  category: z.string().trim().min(2, "Select or enter a category.").max(60),
  unitName: z.string().trim().min(1, "Unit is required.").max(25),
  purchasePrice: decimalString.default("0.00"),
  stockQty: decimalString.default("0"),
  minStockLevel: decimalString.default("2"),
  expiryDate: z.string().trim().optional().or(z.literal("")),
  notes: z.string().trim().max(250).optional().or(z.literal("")),
  isActive: z.boolean().default(true),
});

export const ingredientAdjustSchema = z.object({
  type: z.enum([
    StockMovementType.ADJUSTMENT_IN,
    StockMovementType.ADJUSTMENT_OUT,
    StockMovementType.DAMAGED,
    StockMovementType.EXPIRED,
  ]),
  quantity: decimalString.refine((v) => Number(v) > 0, "Quantity must be greater than 0."),
  reason: z.string().trim().min(2, "Enter a short reason.").max(200),
});
