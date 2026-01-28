import { Hono } from "hono";
import { authMiddleware, optionalAuthMiddleware } from "../../middleware/auth";
import type { ValidateResponse } from "../../schemas/auth.schema";

const validate = new Hono();

/**
 * GET /validate - Validate the current authentication status
 * Uses optional auth middleware to return validation status without requiring auth
 */
validate.get("/", optionalAuthMiddleware, async (c): Promise<Response> => {
  const user = c.get("user");

  if (!user) {
    const response: ValidateResponse = {
      valid: false,
    };
    return c.json(response, 200);
  }

  const response: ValidateResponse = {
    valid: true,
    user: {
      id: user.id,
      uid: user.uid,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isEmailVerified: user.isEmailVerified,
      isActive: user.isActive,
      createdAt: new Date().toISOString(), // We don't have createdAt in AuthUser, using current time
    },
  };

  return c.json(response, 200);
});

/**
 * GET /me - Get current authenticated user (requires auth)
 */
validate.get("/me", authMiddleware, async (c): Promise<Response> => {
  const user = c.get("user");

  const response: ValidateResponse = {
    valid: true,
    user: {
      id: user.id,
      uid: user.uid,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isEmailVerified: user.isEmailVerified,
      isActive: user.isActive,
      createdAt: new Date().toISOString(),
    },
  };

  return c.json(response, 200);
});

export { validate };
