import type {
  Experimental_MCPEventSubscription,
  OAuthClientInformation,
  OAuthTokens,
} from "@ai-sdk/mcp";
import type { ChannelTarget } from "@ned/channels";
import type { ModelMessage } from "ai";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const jobs = sqliteTable("jobs", {
  id: text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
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

export const mcpServers = sqliteTable("mcp_servers", {
  name: text().primaryKey(),
  url: text().notNull(),
  headers: text({ mode: "json" }).$type<Record<string, string>>(),
  clientInformation: text("client_information", {
    mode: "json",
  }).$type<OAuthClientInformation>(),
  tokens: text({ mode: "json" }).$type<OAuthTokens>(),
  codeVerifier: text("code_verifier"),
  oauthState: text("oauth_state"),
});

export const mcpEventSubscriptions = sqliteTable("mcp_event_subscriptions", {
  key: text().primaryKey(),
  id: text().unique(),
  serverName: text("server_name")
    .notNull()
    .references(() => mcpServers.name, { onDelete: "cascade" }),
  prompt: text().notNull(),
  channel: text({ mode: "json" }).$type<ChannelTarget>().notNull(),
  subscription: text({ mode: "json" })
    .$type<Experimental_MCPEventSubscription>()
    .notNull(),
});
