import { Umzug } from "umzug";
import { storage } from "./index.ts";

const MIGRATION_LOG_KEY = "migrations.json";

const executed = async () =>
  (await storage.getItem<string[]>(MIGRATION_LOG_KEY)) ?? [];

export const umzug = new Umzug({
  migrations: { glob: "migrations/*.ts" },
  context: storage,
  storage: {
    executed,
    logMigration: async ({ name }) =>
      storage.setItem(MIGRATION_LOG_KEY, [...(await executed()), name]),
    unlogMigration: async ({ name }) =>
      storage.setItem(
        MIGRATION_LOG_KEY,
        (await executed()).filter((migration) => migration !== name)
      ),
  },
  logger: console,
  create: { folder: "migrations" },
});
