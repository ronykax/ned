import type {
  Experimental_MCPEventStore,
  OAuthClientProvider,
} from "@ai-sdk/mcp";
import { createMCPClient } from "@ai-sdk/mcp";
import type { mcpServers } from "@ned/db/schema";
import { createGuardedFetch } from "guarded-fetch";
import { createOAuthProvider } from "./oauth-provider.ts";

export type McpServer = typeof mcpServers.$inferInsert;

export const fetch = createGuardedFetch();

export const createClient = (
  server: McpServer,
  {
    authProvider = createOAuthProvider(server.name),
    eventStore,
  }: {
    authProvider?: OAuthClientProvider;
    eventStore?: Experimental_MCPEventStore;
  } = {}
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
    experimental_events: eventStore && { store: eventStore },
  });
