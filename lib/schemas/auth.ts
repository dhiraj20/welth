import { z } from "zod";

export const signUpSchema = z.object({
  firstName: z.string().min(1, "First name is required").max(100),
  lastName: z.string().min(1, "Last name is required").max(100),
  email: z.email("Enter a valid email").trim().min(1, "Email is required"),
  password: z.string().min(8, "Password must be at least 8 characters long"),
});

export type SignUpFormSchema = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z.email("Enter a valid email").trim().min(1, "Email is required"),
  password: z.string().min(8, "Password must be at least 8 characters long"),
});

export type SignInFormSchema = z.infer<typeof signInSchema>;

export const codeSchema = z.object({
  code: z.string().min(1, "Code is required"),
});

export type CodeFormSchema = z.infer<typeof codeSchema>;
