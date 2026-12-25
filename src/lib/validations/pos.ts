import { PaymentMethod } from "@prisma/client";
import { z } from "zod";

export const checkoutItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1.").max(1000),
});

export const checkoutPaymentSchema = z.object({
  method: z.nativeEnum(PaymentMethod),
  amount: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid payment amount."),
  reference: z.string().trim().max(80).optional().or(z.literal("")),
});

export const checkoutSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(100),
  terminalCode: z.string().trim().min(1).max(20).default("POS1"),
  customerName: z.string().trim().max(80).optional().or(z.literal("")),
  discountAmount: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Invalid discount amount.")
    .default("0"),
  isOfflineSync: z.boolean().optional(),
  clientSoldAt: z.string().datetime().optional(),
  items: z.array(checkoutItemSchema).min(1, "Add at least one drink to the bill."),
  payments: z.array(checkoutPaymentSchema).min(1, "Select a payment method."),
});

export const voidBillSchema = z.object({
  reason: z.string().trim().min(2, "Enter a reason for cancelling this bill.").max(200),
});
