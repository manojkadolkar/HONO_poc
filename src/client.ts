import { hc } from "hono/client";
import type { AppType } from "./app";

/**
 * Create a type-safe Hono RPC client for the API.
 *
 * Usage:
 * ```typescript
 * import { createClient } from "flowarch-hono-backend/client";
 *
 * const client = createClient("http://localhost:3001/api");
 *
 * // Type-safe API calls
 * const response = await client.auth.signin.$post({
 *   json: { email: "user@example.com", password: "password123" }
 * });
 *
 * if (response.ok) {
 *   const data = await response.json();
 *   console.log(data.token);
 * }
 * ```
 */
export function createClient(baseUrl: string) {
  return hc<AppType>(baseUrl);
}

// Re-export the AppType for external use
export type { AppType };
