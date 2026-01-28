import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";
import { HTTPException } from "hono/http-exception";
import { authRoutes } from "./routes/auth";
import { organizationRoutes } from "./routes/organizations";
import { workspaceRoutes } from "./routes/workspaces";
import type { ErrorResponse } from "./schemas/auth.schema";

// ============ Create Hono App ============

const app = new Hono();

// ============ Global Middleware ============

app.use("*", logger());
app.use("*", secureHeaders());
app.use(
  "*",
  cors({
    origin: (origin) => {
      // Allow requests from configured origins
      const allowedOrigins = process.env.CORS_ORIGINS?.split(",") ?? [
        "http://localhost:3000",
        "http://localhost:5173",
      ];
      return allowedOrigins.includes(origin) ? origin : allowedOrigins[0] ?? "";
    },
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "Cookie"],
    exposeHeaders: ["Set-Cookie"],
  })
);

// ============ Health Check ============

app.get("/health", (c) => {
  return c.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version ?? "1.0.0",
  });
});

// ============ API Routes ============

const api = new Hono();

// Mount route modules
api.route("/auth", authRoutes);
api.route("/organizations", organizationRoutes);
api.route("/workspaces", workspaceRoutes);

// Mount API routes under /api
app.route("/api", api);

// ============ Global Error Handler ============

app.onError((err, c) => {
  console.error("Unhandled error:", err);

  if (err instanceof HTTPException) {
    const response: ErrorResponse = {
      error: err.message,
    };
    return c.json(response, err.status);
  }

  const response: ErrorResponse = {
    error: "Internal server error",
  };
  return c.json(response, 500);
});

// ============ 404 Handler ============

app.notFound((c) => {
  const response: ErrorResponse = {
    error: "Not found",
  };
  return c.json(response, 404);
});

// ============ Export App and Types ============

export { app };

// Export type for Hono RPC client
export type AppType = typeof api;
