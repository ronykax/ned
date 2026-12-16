import type { MCPClient } from "@ai-sdk/mcp";
import { UnauthorizedError } from "@ai-sdk/mcp";
import { db } from "@ned/db";
import { mcpServers } from "@ned/db/schema";
import type { McpServer } from "./client.ts";
import { createClient } from "./client.ts";
import { createOAuthProvider } from "./oauth-provider.ts";

export { subscribeToMcpEvent } from "./events.ts";

const clients = new Map<string, MCPClient>();

const connect = async (server: McpServer) => {
  try {
    clients.set(server.name, await createClient(server));
  } catch (error) {
    console.error(`Could not connect to MCP server ${server.name}`, error);
  }
};

const connectSavedServers = async () => {
  const servers = await db.select().from(mcpServers);
  const readyServers = servers.filter(
    (server) => !(server.oauthState || clients.has(server.name))
  );

  await Promise.all(readyServers.map(connect));
};

const listTools = async (serverName: string, client: MCPClient) => {
  const tools = await client.tools();

  return Object.entries(tools).map(
    ([toolName, tool]) => [`${serverName}_${toolName}`, tool] as const
  );
};

export const addMcpServer = async (server: McpServer) => {
  await db
    .insert(mcpServers)
    .values(server)
    .onConflictDoUpdate({ target: mcpServers.name, set: server });

  await clients.get(server.name)?.close();
  clients.delete(server.name);

  let signInUrl: URL | undefined;
  const authProvider = createOAuthProvider(server.name, (url) => {
    signInUrl = url;
  });

  try {
    clients.set(server.name, await createClient(server, { authProvider }));
  } catch (error) {
    if (!(error instanceof UnauthorizedError)) {
      throw error;
    }
  }

  return signInUrl;
};

export const mcpTools = async () => {
  await connectSavedServers();

  const toolLists = await Promise.all(
    [...clients].map(([serverName, client]) => listTools(serverName, client))
  );

  return Object.fromEntries(toolLists.flat());
};
