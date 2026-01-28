import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { users } from "../db/schema";
import { verifyJwt, type JwtPayload } from "../lib/auth";
import { parseAuthCookie, extractBearerToken } from "../lib/cookies";

// ============ Auth Context Types ============

export type AuthUser = {
  id: number;
  uid: string;
  email: string;
  firstName: string;
  lastName: string;
  isEmailVerified: boolean;
  isActive: boolean;
};

export type AuthContext = {
  user: AuthUser;
  jwtPayload: JwtPayload;
};

// ============ Auth Middleware ============

/**
 * Authentication middleware that checks BOTH cookie and header authentication.
 * Cookie is checked first, then falls back to Authorization header.
 */
export const authMiddleware = createMiddleware<{
  Variables: AuthContext;
}>(async (c, next) => {
  let token: string | null = null;

  // 1. Check cookie first
  const cookieHeader = c.req.header("cookie");
  token = parseAuthCookie(cookieHeader);

  // 2. Fallback to Authorization header if no cookie token
  if (!token) {
    const authHeader = c.req.header("authorization");
    token = extractBearerToken(authHeader);
  }

  // 3. No token found in either location
  if (!token) {
    throw new HTTPException(401, {
      message: "Authentication required. Provide token via cookie or Authorization header.",
    });
  }

  // 4. Verify the JWT token
  const payload = await verifyJwt(token);
  if (!payload) {
    throw new HTTPException(401, {
      message: "Invalid or expired token",
    });
  }

  // 5. Fetch user from database
  const user = await db.query.users.findFirst({
    where: eq(users.id, payload.userId),
  });

  if (!user) {
    throw new HTTPException(401, {
      message: "User not found",
    });
  }

  if (!user.isActive) {
    throw new HTTPException(403, {
      message: "User account is deactivated",
    });
  }

  // 6. Set authenticated user in context
  c.set("user", {
    id: user.id,
    uid: user.uid,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    isEmailVerified: user.isEmailVerified,
    isActive: user.isActive,
  });
  c.set("jwtPayload", payload);

  await next();
});

/**
 * Optional authentication middleware.
 * Does not throw if no token is provided, but still validates if present.
 */
export const optionalAuthMiddleware = createMiddleware<{
  Variables: Partial<AuthContext>;
}>(async (c, next) => {
  let token: string | null = null;

  // 1. Check cookie first
  const cookieHeader = c.req.header("cookie");
  token = parseAuthCookie(cookieHeader);

  // 2. Fallback to Authorization header
  if (!token) {
    const authHeader = c.req.header("authorization");
    token = extractBearerToken(authHeader);
  }

  // 3. No token - continue without auth context
  if (!token) {
    await next();
    return;
  }

  // 4. Verify the JWT token
  const payload = await verifyJwt(token);
  if (!payload) {
    await next();
    return;
  }

  // 5. Fetch user from database
  const user = await db.query.users.findFirst({
    where: eq(users.id, payload.userId),
  });

  if (user && user.isActive) {
    c.set("user", {
      id: user.id,
      uid: user.uid,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isEmailVerified: user.isEmailVerified,
      isActive: user.isActive,
    });
    c.set("jwtPayload", payload);
  }

  await next();
});
