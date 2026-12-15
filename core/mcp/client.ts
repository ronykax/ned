import type { OAuthClientProvider } from "@ai-sdk/mcp";
import { createMCPClient } from "@ai-sdk/mcp";
import type { mcpServers } from "@ned/db/schema";
import { createGuardedFetch } from "guarded-fetch";
import { createOAuthProvider } from "./oauth-provider.ts";

export type McpServer = typeof mcpServers.$inferInsert;

export const fetch = createGuardedFetch();

export const createClient = (
  server: McpServer,
  authProvider: OAuthClientProvider = createOAuthProvider(server.name)
) =>
  createMCPClient({
    transport: {
      type: "http",
      url: server.url,
      headers: server.headers ?? undefined,
      authProvider,
      fetch,
      redirect: "error",
    },
  });
