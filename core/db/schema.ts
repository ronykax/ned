import type { ChannelTarget } from "@ned/channels";
import type { ModelMessage } from "ai";
import { randomUUIDv7 } from "bun";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const jobs = sqliteTable("jobs", {
  id: text()
    .primaryKey()
    .$defaultFn(() => randomUUIDv7()),
  prompt: text().notNull(),
  channel: text({ mode: "json" }).$type<ChannelTarget>().notNull(),
  everyMs: integer("every_ms"),
  runAt: integer("run_at", { mode: "timestamp" }).notNull(),
});

export const messages = sqliteTable(
  "messages",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    chatId: text("chat_id").notNull(),
    message: text({ mode: "json" }).$type<ModelMessage>().notNull(),
  },
  (table) => [index("messages_chat_id_idx").on(table.chatId)]
);
