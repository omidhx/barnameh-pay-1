// barnameh-pay — graphile-worker entrypoint (same Docker image as web, separate service).
// workers/AGENTS.md: queue is ONLY for SMS, file processing, reports, cleanup,
// gateway UNKNOWN inquiry and scheduling — money/state transitions never go through it.
// Phase 2: no tasks registered yet; the runner boots the queue and waits.
import { run } from "graphile-worker";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("worker: DATABASE_URL is required");
  process.exit(1);
}

const runner = await run({
  connectionString: DATABASE_URL,
  // Task file directory is added when the first jobs land (SMS/file processing).
  concurrency: 5,
  noHandleSignals: false,
  pollIntervalList: { default: 2000 },
});

await runner.promise;
