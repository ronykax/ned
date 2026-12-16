import type {
  Experimental_MCPEventStore,
  Experimental_MCPEvents,
  Experimental_SubscribeEventOptions,
} from "@ai-sdk/mcp";
import type { ChannelTarget } from "@ned/channels";
import { db } from "@ned/db";
import { mcpEventSubscriptions, mcpServers } from "@ned/db/schema";
import type { SQL } from "drizzle-orm";
import { eq } from "drizzle-orm";
import { createClient } from "./client.ts";
import { eventsUrl } from "./env.ts";
import { eventStore } from "./event-store.ts";

const HOUR_MS = 60 * 60 * 1000;
const SUBSCRIPTION_TTL_MS = 7 * 24 * HOUR_MS;
const RENEW_WITHIN_MS = 24 * HOUR_MS;

const withEvents = async <T>(
  serverName: string,
  store: Experimental_MCPEventStore,
  use: (events: Experimental_MCPEvents) => Promise<T>
) => {
  const [server] = await db
    .select()
    .from(mcpServers)
    .where(eq(mcpServers.name, serverName));

  if (!server) {
    throw new Error(`No MCP server named ${serverName}.`);
  }

  const client = await createClient(server, { eventStore: store });

  try {
    return await use(client.experimental_events);
  } finally {
    await client.close();
  }
};

export const subscribeToMcpEvent = async ({
  serverName,
  name,
  arguments: args,
  prompt,
  channel,
}: {
  serverName: string;
  name: string;
  arguments?: Experimental_SubscribeEventOptions["arguments"];
  prompt: string;
  channel: ChannelTarget;
}) => {
  const created: { key?: string } = {};

  const store: Experimental_MCPEventStore = {
    ...eventStore,
    set: async (subscription) => {
      await db.insert(mcpEventSubscriptions).values({
        key: subscription.key,
        serverName,
        prompt,
        channel,
        subscription,
      });
      created.key = subscription.key;
    },
  };

  try {
    const { refreshBefore } = await withEvents(serverName, store, (events) =>
      events.subscribe({
        name,
        arguments: args,
        delivery: {
          mode: "webhook",
          url: eventsUrl,
          allowInsecureLocalhost: true,
        },
        ttlMs: SUBSCRIPTION_TTL_MS,
      })
    );

    return { key: created.key, refreshBefore };
  } catch (error) {
    if (created.key) {
      await eventStore.delete(created.key);
    }
    throw error;
  }
};

export const findEventSubscription = async (where: SQL) => {
  const [row] = await db.select().from(mcpEventSubscriptions).where(where);
  return row;
};

export const renewMcpEventSubscriptions = async () => {
  const rows = await db.select().from(mcpEventSubscriptions);
  const renewBy = Date.now() + RENEW_WITHIN_MS;

  const dueRows = rows.filter(
    ({ subscription: { refreshBefore } }) =>
      typeof refreshBefore === "string" && Date.parse(refreshBefore) < renewBy
  );

  await Promise.all(
    dueRows.map(({ key, serverName, subscription }) =>
      withEvents(serverName, eventStore, (events) =>
        events.refresh({ key })
      ).catch((error) => {
        console.error(
          `Could not renew MCP event ${subscription.name} on ${serverName}`,
          error
        );
      })
    )
  );
};
