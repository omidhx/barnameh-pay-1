// Cross-platform local integration-test runner (tests/AGENTS.md):
// boots `next dev` on an isolated port with DATABASE_URL pointed at the TEST
// database (TEST_DATABASE_URL), waits for readiness, runs vitest, always stops
// the server. Usage:  npm run test:integration:local
import { spawn, spawnSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const PORT = process.env.TEST_PORT ?? "3100";
const BASE_URL = process.env.TEST_BASE_URL ?? `http://127.0.0.1:${PORT}`;
const TEST_DB =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/barnameh_pay_test";

function log(msg: string): void {
  console.log(`[test-integration] ${msg}`);
}

const isWindows = process.platform === "win32";
const server = spawn(
  isWindows ? "npx.cmd" : "npx",
  ["next", "dev", "-p", PORT],
  {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: TEST_DB },
    stdio: ["ignore", "pipe", "pipe"],
    shell: false,
  },
);
server.stdout?.on("data", () => {});
server.stderr?.on("data", (d: Buffer) => process.stderr.write(d));

let ready = false;
try {
  for (let i = 0; i < 60; i += 1) {
    if (server.exitCode !== null) throw new Error(`dev server exited early (code ${server.exitCode})`);
    try {
      const res = await fetch(`${BASE_URL}/api/auth/me`, { signal: AbortSignal.timeout(2000) });
      if (res.status > 0 || res.status === 401) {
        ready = true;
        break;
      }
    } catch {
      // not up yet
    }
    await sleep(1500);
  }
  if (!ready) throw new Error("dev server did not become ready in 90s");
  log(`server ready at ${BASE_URL} (db: test)`);

  const vitest = spawnSync(
    isWindows ? "npm.cmd" : "npm",
    ["run", "test:integration"],
    {
      cwd: process.cwd(),
      env: { ...process.env, TEST_BASE_URL: BASE_URL, TEST_DATABASE_URL: TEST_DB },
      stdio: "inherit",
    },
  );
  process.exitCode = vitest.status ?? 1;
} catch (err) {
  console.error(`[test-integration] ${(err as Error).message}`);
  process.exitCode = 1;
} finally {
  server.kill();
  if (isWindows) {
    // npm.cmd → next dev spawns a child that survives `kill` on Windows.
    spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], { stdio: "ignore" });
  }
  log("dev server stopped");
}
