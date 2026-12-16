import type {
  Experimental_MCPEventStore,
  Experimental_MCPEventSubscription,
} from "@ai-sdk/mcp";
import { db } from "@ned/db";
import { mcpEventSubscriptions } from "@ned/db/schema";
import type { SQL } from "drizzle-orm";
import { eq } from "drizzle-orm";

const findSubscription = async (
  where: SQL
): Promise<Experimental_MCPEventSubscription | undefined> => {
  const [row] = await db
    .select({ subscription: mcpEventSubscriptions.subscription })
    .from(mcpEventSubscriptions)
    .where(where);

  return row?.subscription;
};

export const eventStore: Experimental_MCPEventStore = {
  get: (key) => findSubscription(eq(mcpEventSubscriptions.key, key)),
  getById: (id) => findSubscription(eq(mcpEventSubscriptions.id, id)),

  set: () => {
    throw new Error("Create event subscriptions with subscribeToMcpEvent.");
  },

  update: (key, patch) =>
    db.transaction(async (tx) => {
      const isSubscription = eq(mcpEventSubscriptions.key, key);
      const [row] = await tx
        .select({ subscription: mcpEventSubscriptions.subscription })
        .from(mcpEventSubscriptions)
        .where(isSubscription);

      if (!row) {
        return;
      }

      const subscription = { ...row.subscription, ...patch };

      await tx
        .update(mcpEventSubscriptions)
        .set({ id: subscription.id ?? null, subscription })
        .where(isSubscription);
    }),

  delete: async (key) => {
    await db
      .delete(mcpEventSubscriptions)
      .where(eq(mcpEventSubscriptions.key, key));
  },
};
