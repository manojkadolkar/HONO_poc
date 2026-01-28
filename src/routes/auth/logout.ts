import { Hono } from "hono";
import { createLogoutCookie } from "../../lib/cookies";
import type { LogoutResponse } from "../../schemas/auth.schema";

const logout = new Hono();

/**
 * POST /logout - Clear authentication cookie and log out user
 */
logout.post("/", async (c): Promise<Response> => {
  // Clear the auth cookie by setting it to empty with immediate expiration
  c.header("Set-Cookie", createLogoutCookie());

  const response: LogoutResponse = {
    success: true,
    message: "Logged out successfully",
  };

  return c.json(response, 200);
});

export { logout };
