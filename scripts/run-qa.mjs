import { spawn } from "node:child_process";

const MODE = process.argv[2] || "e2e"; // "e2e" or "record"

async function waitForUrl(url, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function runCommand(cmd, args) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: "inherit", shell: true });
    child.on("close", (code) => resolve(code ?? 1));
  });
}

async function main() {
  const api = spawn("node", ["apps/api/dist/server.js"], { stdio: "pipe" });
  api.stdout.on("data", (d) => process.stdout.write(`[api] ${d}`));
  api.stderr.on("data", (d) => process.stderr.write(`[api] ${d}`));

  const web = spawn("npm", ["run", "start", "-w", "@katori/web"], {
    stdio: "pipe",
    shell: true
  });
  web.stdout.on("data", (d) => process.stdout.write(`[web] ${d}`));
  web.stderr.on("data", (d) => process.stderr.write(`[web] ${d}`));

  let exitCode = 1;
  try {
    await waitForUrl("http://127.0.0.1:4000/api/health", 30000);
    await waitForUrl("http://127.0.0.1:3000/demo", 30000);
    console.log("[qa] Both API (4000) and Web (3000) are ready.");

    if (MODE === "e2e") {
      exitCode = await runCommand("npx", ["playwright", "test"]);
    } else if (MODE === "record") {
      exitCode = await runCommand("node", ["scripts/record-walkthrough.mjs"]);
    } else if (MODE === "produce") {
      exitCode = await runCommand("node", ["scripts/produce-video.mjs"]);
    } else if (MODE === "all") {
      exitCode = await runCommand("npx", ["playwright", "test"]);
      if (exitCode === 0) {
        exitCode = await runCommand("node", ["scripts/record-walkthrough.mjs"]);
      }
    }
  } finally {
    try { web.kill("SIGTERM"); } catch {}
    try { api.kill("SIGTERM"); } catch {}
    // Ensure clean exit on Windows
    await new Promise((r) => setTimeout(r, 800));
  }

  process.exit(exitCode);
}

main().catch((err) => {
  console.error("[qa] Error:", err);
  process.exit(1);
});

