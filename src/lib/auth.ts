import * as jose from "jose";
import { z } from "zod";

// ============ JWT Payload Schema ============

export const JwtPayloadSchema = z.object({
  sub: z.string(),
  userId: z.number(),
  email: z.string().email(),
  iat: z.number(),
  exp: z.number(),
});

export type JwtPayload = z.infer<typeof JwtPayloadSchema>;

// ============ JWT Configuration ============

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? "your-super-secret-jwt-key-change-in-production"
);
const JWT_ALGORITHM = "HS256";
const JWT_ISSUER = "flowarch-hono-backend";
const JWT_AUDIENCE = "flowarch-client";

// 7 days in seconds
export const JWT_EXPIRATION_SECONDS = 7 * 24 * 60 * 60;

// ============ JWT Functions ============

export async function generateJwt(payload: {
  userId: number;
  email: string;
}): Promise<{ token: string; expiresAt: Date }> {
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = new Date((now + JWT_EXPIRATION_SECONDS) * 1000);

  const token = await new jose.SignJWT({
    sub: String(payload.userId),
    userId: payload.userId,
    email: payload.email,
  })
    .setProtectedHeader({ alg: JWT_ALGORITHM })
    .setIssuedAt(now)
    .setExpirationTime(now + JWT_EXPIRATION_SECONDS)
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .sign(JWT_SECRET);

  return { token, expiresAt };
}

export async function verifyJwt(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jose.jwtVerify(token, JWT_SECRET, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    const result = JwtPayloadSchema.safeParse({
      sub: payload.sub,
      userId: payload.userId,
      email: payload.email,
      iat: payload.iat,
      exp: payload.exp,
    });

    if (!result.success) {
      return null;
    }

    return result.data;
  } catch {
    return null;
  }
}

// ============ Password Hashing ============

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = Array.from(salt).map(b => b.toString(16).padStart(2, "0")).join("");

  const encoder = new TextEncoder();
  const data = encoder.encode(password + saltHex);

  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");

  return `${saltHex}:${hashHex}`;
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const [saltHex, storedHash] = hash.split(":");

  if (!saltHex || !storedHash) {
    return false;
  }

  const encoder = new TextEncoder();
  const data = encoder.encode(password + saltHex);

  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const computedHash = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");

  return computedHash === storedHash;
}
