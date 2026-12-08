import "dotenv/config";
import { defineConfig } from "drizzle-kit";

/**
 * Migrations-as-code config. Reads the DIRECT (non-pooled) connection string
 * from the environment — never the pooler URL. Falls back to the local
 * database for development.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:5432/app_db",
  },
});
