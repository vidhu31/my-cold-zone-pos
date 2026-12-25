import { AttendanceStatus, PaymentMethod } from "@prisma/client";
import { z } from "zod";

const moneyString = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid amount (e.g. 12000 or 500.00).");

export const employeeSchema = z.object({
  name: z.string().trim().min(2, "Employee name must be at least 2 characters.").max(100),
  phone: z.string().trim().min(6, "Enter a valid phone number.").max(25),
  email: z.string().trim().email("Invalid email.").optional().or(z.literal("")),
  address: z.string().trim().max(250).optional().or(z.literal("")),
  designation: z.string().trim().min(2, "Role / designation is required.").max(80),
  joiningDate: z.string().trim().min(1, "Joining date is required."),
  baseSalary: moneyString,
  isActive: z.boolean().default(true),
});

export const attendanceSchema = z.object({
  employeeId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format."),
  status: z.nativeEnum(AttendanceStatus),
  notes: z.string().trim().max(200).optional().or(z.literal("")),
});

export const salarySaveSchema = z.object({
  employeeId: z.string().min(1),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2020).max(2100),
  workingDays: z.coerce.number().int().min(1).max(31),
  presentDays: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Invalid present days."),
  attendanceDeduction: moneyString.default("0.00"),
  bonus: moneyString.default("0.00"),
  advanceDeduction: moneyString.default("0.00"),
  otherDeductions: moneyString.default("0.00"),
  notes: z.string().trim().max(250).optional().or(z.literal("")),
});

export const salaryPaymentSchema = z.object({
  amount: moneyString.refine((v) => Number(v) > 0, "Payment amount must be greater than 0."),
  method: z.nativeEnum(PaymentMethod),
  reference: z.string().trim().max(80).optional().or(z.literal("")),
  notes: z.string().trim().max(200).optional().or(z.literal("")),
});
