import { defineConfig } from "drizzle-kit";
import { env } from "./env.ts";

export default defineConfig({
  dialect: "turso",
  schema: "./schema.ts",
  out: "./migrations",
  dbCredentials: {
    url: env.DATABASE_URL,
    authToken: env.DATABASE_AUTH_TOKEN,
  },
});
