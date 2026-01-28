import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq } from "drizzle-orm";
import { db } from "../../db";
import { users } from "../../db/schema";
import { SignInBodySchema, type AuthResponse, type ErrorResponse } from "../../schemas/auth.schema";
import { generateJwt, verifyPassword } from "../../lib/auth";
import { createAuthCookie } from "../../lib/cookies";

const signin = new Hono();

signin.post(
  "/",
  zValidator("json", SignInBodySchema, (result, c): Response | void => {
    if (!result.success) {
      const response: ErrorResponse = {
        error: "Validation failed",
        details: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      };
      return c.json(response, 400);
    }
  }),
  async (c): Promise<Response> => {
    const body = c.req.valid("json");

    // 1. Find user by email
    const user = await db.query.users.findFirst({
      where: eq(users.email, body.email.toLowerCase()),
      with: {
        accounts: true,
      },
    });

    if (!user) {
      const response: ErrorResponse = { error: "Invalid email or password" };
      return c.json(response, 401);
    }

    // 2. Check if user is active
    if (!user.isActive) {
      const response: ErrorResponse = { error: "Account is deactivated" };
      return c.json(response, 403);
    }

    // 3. Find credentials account
    const credentialsAccount = user.accounts.find(
      (account) => account.provider === "credentials"
    );

    if (!credentialsAccount?.password) {
      const response: ErrorResponse = {
        error: "Password authentication not available for this account",
      };
      return c.json(response, 401);
    }

    // 4. Verify password
    const isValidPassword = await verifyPassword(
      body.password,
      credentialsAccount.password
    );

    if (!isValidPassword) {
      const response: ErrorResponse = { error: "Invalid email or password" };
      return c.json(response, 401);
    }

    // 5. Generate JWT
    const { token, expiresAt } = await generateJwt({
      userId: user.id,
      email: user.email,
    });

    // 6. Set HTTP-only cookie
    c.header("Set-Cookie", createAuthCookie(token));

    // 7. Return response with token in body (for header-based clients)
    const response: AuthResponse = {
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        isEmailVerified: user.isEmailVerified,
        isActive: user.isActive,
        createdAt: user.createdAt.toISOString(),
      },
      token,
      expiresAt: expiresAt.toISOString(),
    };

    return c.json(response, 200);
  }
);

export { signin };
