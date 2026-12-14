import type { ChannelTarget } from "@ned/agent/channels";
import type { ModelMessage } from "ai";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const jobs = sqliteTable("jobs", {
  id: text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  prompt: text().notNull(),
  channel: text({ mode: "json" }).$type<ChannelTarget>().notNull(),
  everyMs: integer("every_ms"),
  runAt: integer("run_at", { mode: "timestamp" }).notNull(),
});

export const chats = sqliteTable("chats", {
  channel: text().primaryKey(),
  messages: text({ mode: "json" }).$type<ModelMessage[]>().notNull(),
});
