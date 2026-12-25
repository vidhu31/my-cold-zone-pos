import { RoleName } from "@prisma/client";
import { z } from "zod";

export const createUserSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters.").max(100),
  pin: z
    .string()
    .trim()
    .regex(/^\d{4,6}$/, "PIN must be 4 to 6 digits.")
    .optional()
    .or(z.literal("")),
  role: z.nativeEnum(RoleName),
});

export const updateUserSchema = z.object({
  userId: z.string().min(1),
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  role: z.nativeEnum(RoleName),
  isActive: z.boolean(),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters.")
    .max(100)
    .optional()
    .or(z.literal("")),
  newPin: z
    .string()
    .trim()
    .regex(/^\d{4,6}$/, "PIN must be 4 to 6 digits.")
    .optional()
    .or(z.literal("")),
});
