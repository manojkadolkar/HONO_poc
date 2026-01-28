import { z } from "zod";

// ============ Request Schemas ============

export const SignInBodySchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const SignUpBodySchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  firstName: z.string().min(1, "First name is required").max(100),
  lastName: z.string().min(1, "Last name is required").max(100),
  orgName: z.string().min(1, "Organization name is required").max(200).optional(),
});

export const ValidateTokenBodySchema = z.object({
  token: z.string().min(1, "Token is required"),
});

// ============ Response Schemas ============

export const UserResponseSchema = z.object({
  id: z.number(),
  uid: z.string().uuid(),
  email: z.string().email(),
  firstName: z.string(),
  lastName: z.string(),
  isEmailVerified: z.boolean(),
  isActive: z.boolean(),
  createdAt: z.string().datetime(),
});

export const AuthResponseSchema = z.object({
  user: UserResponseSchema,
  token: z.string(),
  expiresAt: z.string().datetime(),
});

export const ValidateResponseSchema = z.object({
  valid: z.boolean(),
  user: UserResponseSchema.optional(),
});

export const LogoutResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
});

export const ErrorResponseSchema = z.object({
  error: z.string(),
  details: z.array(z.object({
    field: z.string().optional(),
    message: z.string(),
  })).optional(),
});

// ============ Inferred Types ============

export type SignInBody = z.infer<typeof SignInBodySchema>;
export type SignUpBody = z.infer<typeof SignUpBodySchema>;
export type ValidateTokenBody = z.infer<typeof ValidateTokenBodySchema>;

export type UserResponse = z.infer<typeof UserResponseSchema>;
export type AuthResponse = z.infer<typeof AuthResponseSchema>;
export type ValidateResponse = z.infer<typeof ValidateResponseSchema>;
export type LogoutResponse = z.infer<typeof LogoutResponseSchema>;
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
