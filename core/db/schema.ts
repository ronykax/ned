import type { Channel } from "@ned/channels/schema";
import type { ModelMessage } from "ai";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const jobs = sqliteTable("jobs", {
  id: text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  channel: text({ mode: "json" }).$type<Channel>().notNull(),
  prompt: text().notNull(),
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
