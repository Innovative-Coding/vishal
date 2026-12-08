import { z } from "zod";

/* ---------------- REGISTER ---------------- */

export const registerSchema = z.object({

  name: z
    .string()
    .trim()
    .min(2, "Name must contain at least 2 characters")
    .max(100, "Name must be less than 100 characters")
    .regex(/^\D+$/, "Name cannot contain numbers")
    .regex(/^(?!.*(?:<|>|\{|\}|;|https?:\/\/))(?!.*\s{2,}).+$/i, "Name contains unsupported characters"),

  email: z
    .string()
    .email("Invalid email address")
    .max(254),

  phone: z
    .string()
    .regex(/^\d{10}$/, "Phone must be exactly 10 digits"),

  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Z]/, "Must contain an uppercase letter")
    .regex(/[a-z]/, "Must contain a lowercase letter")
    .regex(/[0-9]/, "Must contain a number")
    .regex(/[@$!%*?&]/, "Must contain a special character"),

  confirmPassword: z.string(),

  termsAccepted: z.boolean().refine(val => val === true, {
    message: "You must accept the terms"
  })

}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"]
});


/* ---------------- LOGIN ---------------- */

export const loginSchema = z.object({

  email_or_phone: z
    .string()
    .trim()
    .min(1, "Email or phone is required")
    .max(254, "Identifier is too long"),

  password: z
    .string()
    .min(8, "Password must be at least 8 characters")

});


/* ---------------- FORGOT PASSWORD ---------------- */

export const forgotPasswordSchema = z.object({

  email: z
    .string()
    .email("Enter a valid email")

});