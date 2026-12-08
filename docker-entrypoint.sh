#!/bin/sh
# Production entrypoint: wait for Postgres, apply the schema (migrations as
# code — safe to re-run, no-ops when in sync), load idempotent seed data,
# then start the storefront.
set -e

echo "Waiting for Postgres at ${PGHOST:-db}:${PGPORT:-5432}..."
node -e '
const net = require("node:net");
const host = process.env.PGHOST || "db";
const port = Number(process.env.PGPORT || 5432);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (let i = 0; i < 60; i++) {
    try {
      await new Promise((resolve, reject) => {
        const socket = net.connect(port, host, () => {
          socket.end();
          resolve();
        });
        socket.on("error", reject);
      });
      process.exit(0);
    } catch {
      await wait(1000);
    }
  }
  console.error("Postgres did not become ready in time");
  process.exit(1);
})();
'

echo "Applying database schema..."
npx drizzle-kit push --force

echo "Loading base data (idempotent)..."
npx tsx scripts/seed.ts

echo "Starting CHRIST COMMERCE..."
exec npm run start -- -p 3000
