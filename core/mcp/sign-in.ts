import { auth } from "@ai-sdk/mcp";
import { db } from "@ned/db";
import { mcpServers } from "@ned/db/schema";
import { eq } from "drizzle-orm";
import { fetch } from "./client.ts";
import { createOAuthProvider } from "./oauth-provider.ts";

export const finishMcpSignIn = async (redirectUrl: URL) => {
  const params = redirectUrl.searchParams;
  const state = params.get("state") ?? "";

  const [server] = await db
    .select()
    .from(mcpServers)
    .where(eq(mcpServers.oauthState, state));

  if (!server) {
    throw new Error("No MCP sign-in matches this redirect.");
  }

  await auth(createOAuthProvider(server.name), {
    serverUrl: server.url,
    authorizationCode: params.get("code") ?? undefined,
    callbackState: state,
    callbackIssuer: params.get("iss") ?? undefined,
    fetchFn: fetch,
  });

  await db
    .update(mcpServers)
    .set({ codeVerifier: null, oauthState: null })
    .where(eq(mcpServers.name, server.name));
};
