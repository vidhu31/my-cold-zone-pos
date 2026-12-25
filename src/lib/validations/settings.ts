import { PrinterConnectionType } from "@prisma/client";
import { z } from "zod";

export const shopSettingsSchema = z.object({
  shopName: z.string().trim().min(2, "Shop name must be at least 2 characters.").max(120),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  email: z.string().trim().email("Invalid email address.").optional().or(z.literal("")),
  taxId: z.string().trim().max(60).optional().or(z.literal("")),
  currencySymbol: z.string().trim().min(1).max(8),
  currencyCode: z.string().trim().min(2).max(10),
  invoicePrefix: z
    .string()
    .trim()
    .min(1, "Invoice prefix is required.")
    .max(12)
    .regex(/^[A-Za-z0-9-]+$/, "Use only letters, numbers, or dashes."),
  defaultTaxRate: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid tax rate (e.g. 5 or 18.00).")
    .refine((v) => Number(v) >= 0 && Number(v) <= 100, "Tax rate must be between 0 and 100."),
  taxInclusive: z.boolean(),
  receiptFooter: z.string().trim().max(250),
  printerPaperWidthMm: z.union([z.literal(58), z.literal(80)]),
  printerConnectionType: z.nativeEnum(PrinterConnectionType),
  printerTarget: z.string().trim().max(120).optional().or(z.literal("")),
  autoPrintReceipt: z.boolean(),
  openCashDrawer: z.boolean(),
});

export type ShopSettingsInput = z.infer<typeof shopSettingsSchema>;
