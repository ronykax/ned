import { experimental_createMCPEventWebhook } from "@ai-sdk/mcp";
import { db } from "@ned/db";
import { jobs, mcpEventSubscriptions } from "@ned/db/schema";
import { createEnv } from "@t3-oss/env-core";
import { eq } from "drizzle-orm";
import { Elysia } from "elysia";
import { z } from "zod";
import { env as mcpEnv } from "./env.ts";
import { eventStore } from "./event-store.ts";
import { findEventSubscription, renewMcpEventSubscriptions } from "./events.ts";
import { finishMcpSignIn } from "./sign-in.ts";

const env = createEnv({
  server: {
    MCP_PORT: z.coerce.number(),
  },
  extends: [mcpEnv],
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});

const RENEW_INTERVAL_MS = 60 * 60 * 1000;

const queueJob = async ({
  subscriptionId,
  jobId,
  buildPrompt,
}: {
  subscriptionId: string;
  jobId: string;
  buildPrompt: (owner: { prompt: string; serverName: string }) => string;
}) => {
  const owner = await findEventSubscription(
    eq(mcpEventSubscriptions.id, subscriptionId)
  );

  if (!owner) {
    throw new Error(`No MCP event subscription with ID ${subscriptionId}.`);
  }

  await db
    .insert(jobs)
    .values({
      id: `${subscriptionId}:${jobId}`,
      prompt: buildPrompt(owner),
      channel: owner.channel,
      runAt: new Date(),
    })
    .onConflictDoNothing();
};

const handleEvent = experimental_createMCPEventWebhook({
  store: eventStore,
  onEvent: ({ subscription, event }) =>
    queueJob({
      subscriptionId: subscription.id,
      jobId: event.eventId,
      buildPrompt: ({ prompt, serverName }) => `${prompt}

<mcp_event server="${serverName}" name="${event.name}" time="${event.timestamp}">
${JSON.stringify(event.data, null, 2)}
</mcp_event>`,
    }),
  onTerminated: ({ subscription, messageId, termination }) =>
    queueJob({
      subscriptionId: subscription.id,
      jobId: messageId,
      buildPrompt: ({ serverName }) =>
        `Tell the user that ${serverName} ended the subscription to ${subscription.name}: ${termination.error.message}`,
    }),
  onError: console.error,
});

new Elysia()
  .post("/events", ({ request }) => handleEvent(request), { parse: "none" })
  .get("/callback", async ({ request }) => {
    await finishMcpSignIn(new URL(request.url));
    return "Signed in. You can close this tab.";
  })
  .listen(env.MCP_PORT);

await renewMcpEventSubscriptions();
setInterval(renewMcpEventSubscriptions, RENEW_INTERVAL_MS);
