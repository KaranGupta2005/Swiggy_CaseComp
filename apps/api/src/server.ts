import { createApp } from "./app.js";
import { API_HOST, API_PORT } from "./config.js";
import { connectDatabase, disconnectDatabase } from "./db.js";
import { getLatestOrDefaultRun } from "./services/runService.js";

async function main() {
  const dbStatus = await connectDatabase();
  console.log(`[katori-api] Storage: ${dbStatus.label}`);
  if (dbStatus.blocker) {
    console.warn(`[katori-api] MongoDB blocker: ${dbStatus.blocker}`);
  }

  // Ensure a default quick_demo run exists on boot
  const defaultRun = await getLatestOrDefaultRun();
  console.log(`[katori-api] Ready run: ${defaultRun.runId} (${defaultRun.scenario}, status=${defaultRun.status})`);

  const app = createApp();
  const server = app.listen(API_PORT, API_HOST, () => {
    console.log(`[katori-api] Listening at http://${API_HOST}:${API_PORT}`);
  });

  const shutdown = async () => {
    console.log("[katori-api] Shutting down...");
    server.close();
    await disconnectDatabase(false);
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[katori-api] Fatal startup error:", err);
  process.exit(1);
});

