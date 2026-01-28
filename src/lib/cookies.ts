import { serialize, parse, type SerializeOptions } from "cookie";

// ============ Cookie Configuration ============

export const AUTH_COOKIE_NAME = "flowarch_auth_token";

export const COOKIE_OPTIONS: SerializeOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: 7 * 24 * 60 * 60, // 7 days in seconds
};

// ============ Cookie Functions ============

export function createAuthCookie(token: string): string {
  return serialize(AUTH_COOKIE_NAME, token, COOKIE_OPTIONS);
}

export function createLogoutCookie(): string {
  return serialize(AUTH_COOKIE_NAME, "", {
    ...COOKIE_OPTIONS,
    maxAge: 0,
    expires: new Date(0),
  });
}

export function parseAuthCookie(cookieHeader: string | undefined): string | null {
  if (!cookieHeader) {
    return null;
  }

  const cookies = parse(cookieHeader);
  return cookies[AUTH_COOKIE_NAME] ?? null;
}

export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader) {
    return null;
  }

  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0]?.toLowerCase() !== "bearer") {
    return null;
  }

  return parts[1] ?? null;
}
