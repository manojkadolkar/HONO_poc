import { serve } from "@hono/node-server";
import { app } from "./app";

const PORT = parseInt(process.env.PORT ?? "3001", 10);

console.log(`
╔═══════════════════════════════════════════════════════════════╗
║             FlowArch Hono Backend Server                      ║
╠═══════════════════════════════════════════════════════════════╣
║  Server running on port ${PORT}                                  ║
║  Health check: http://localhost:${PORT}/health                   ║
║  API base: http://localhost:${PORT}/api                          ║
╚═══════════════════════════════════════════════════════════════╝
`);

serve({
  fetch: app.fetch,
  port: PORT,
});
