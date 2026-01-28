import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq } from "drizzle-orm";
import { db } from "../../db";
import { users, userAccounts } from "../../db/schema";
import { orgs, orgUsers } from "../../db/schema/orgs";
import { SignUpBodySchema, type AuthResponse, type ErrorResponse } from "../../schemas/auth.schema";
import { generateJwt, hashPassword } from "../../lib/auth";
import { createAuthCookie } from "../../lib/cookies";

const signup = new Hono();

signup.post(
  "/",
  zValidator("json", SignUpBodySchema, (result, c): Response | void => {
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

    // 1. Check if user already exists
    const existingUser = await db.query.users.findFirst({
      where: eq(users.email, body.email.toLowerCase()),
    });

    if (existingUser) {
      const response: ErrorResponse = { error: "Email already registered" };
      return c.json(response, 409);
    }

    // 2. Hash password
    const hashedPassword = await hashPassword(body.password);

    // 3. Create user, account, org, and org membership in transaction
    const result = await db.transaction(async (tx) => {
      // Create user
      const [newUser] = await tx
        .insert(users)
        .values({
          email: body.email.toLowerCase(),
          firstName: body.firstName,
          lastName: body.lastName,
          isEmailVerified: false,
          isActive: true,
        })
        .returning();

      if (!newUser) {
        throw new Error("Failed to create user");
      }

      // Create user account with credentials
      await tx.insert(userAccounts).values({
        userId: newUser.id,
        provider: "credentials",
        password: hashedPassword,
      });

      // Create default organization
      const orgName = body.orgName ?? `${body.firstName}'s Organization`;
      const [newOrg] = await tx
        .insert(orgs)
        .values({
          name: orgName,
          isActive: true,
          subscriptionStatus: "trialing",
        })
        .returning();

      if (!newOrg) {
        throw new Error("Failed to create organization");
      }

      // Add user as owner of the org
      await tx.insert(orgUsers).values({
        orgId: newOrg.id,
        userId: newUser.id,
        role: "owner",
        isDefault: true,
        status: "ACTIVE",
      });

      return { user: newUser, org: newOrg };
    });

    // 4. Generate JWT
    const { token, expiresAt } = await generateJwt({
      userId: result.user.id,
      email: result.user.email,
    });

    // 5. Set HTTP-only cookie
    c.header("Set-Cookie", createAuthCookie(token));

    // 6. Return response
    const response: AuthResponse = {
      user: {
        id: result.user.id,
        uid: result.user.uid,
        email: result.user.email,
        firstName: result.user.firstName,
        lastName: result.user.lastName,
        isEmailVerified: result.user.isEmailVerified,
        isActive: result.user.isActive,
        createdAt: result.user.createdAt.toISOString(),
      },
      token,
      expiresAt: expiresAt.toISOString(),
    };

    return c.json(response, 201);
  }
);

export { signup };
