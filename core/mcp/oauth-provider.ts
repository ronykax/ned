import type { OAuthClientProvider } from "@ai-sdk/mcp";
import { db } from "@ned/db";
import { mcpServers } from "@ned/db/schema";
import { eq } from "drizzle-orm";
import { env } from "./env.ts";

export const createOAuthProvider = (
  serverName: string,
  onAuthorizationUrl?: (url: URL) => void
): OAuthClientProvider => {
  const isServer = eq(mcpServers.name, serverName);

  const loadServer = async () => {
    const [server] = await db.select().from(mcpServers).where(isServer);
    return server;
  };

  return {
    redirectUrl: env.MCP_OAUTH_REDIRECT_URL,
    clientMetadata: {
      client_name: "Ned",
      redirect_uris: [env.MCP_OAUTH_REDIRECT_URL],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    },

    clientInformation: async () => {
      const server = await loadServer();
      return server?.clientInformation ?? undefined;
    },
    saveClientInformation: async (clientInformation) => {
      await db.update(mcpServers).set({ clientInformation }).where(isServer);
    },

    tokens: async () => {
      const server = await loadServer();
      return server?.tokens ?? undefined;
    },
    saveTokens: async (tokens) => {
      await db.update(mcpServers).set({ tokens }).where(isServer);
    },

    codeVerifier: async () => {
      const server = await loadServer();
      return server?.codeVerifier ?? "";
    },
    saveCodeVerifier: async (codeVerifier) => {
      await db.update(mcpServers).set({ codeVerifier }).where(isServer);
    },

    state: () => crypto.randomUUID(),
    storedState: async () => {
      const server = await loadServer();
      return server?.oauthState ?? undefined;
    },
    saveState: async (oauthState) => {
      await db.update(mcpServers).set({ oauthState }).where(isServer);
    },

    redirectToAuthorization: (url) => onAuthorizationUrl?.(url),
  };
};
