import { db } from "@ned/db";
import { messages } from "@ned/db/schema";
import type { ModelMessage } from "ai";
import { createSummaryMessage, generateText, splitMessages } from "ai";
import { eq } from "drizzle-orm";
import prompt from "./compaction.md" with { type: "text" };

const MAX_TOKENS = 150_000;
const CHARS_PER_TOKEN = 4;
const KEEP_RECENT_EXCHANGES = 4;

const estimateTokens = (history: ModelMessage[]) =>
  JSON.stringify(history).length / CHARS_PER_TOKEN;

export const compact = async ({
  chatId,
  history,
}: {
  chatId: string;
  history: ModelMessage[];
}) => {
  if (estimateTokens(history) < MAX_TOKENS) {
    return history;
  }

  const { older, recent } = splitMessages({
    messages: history,
    keepRecentExchanges: KEEP_RECENT_EXCHANGES,
  });

  if (older.length === 0) {
    return history;
  }

  const { text } = await generateText({
    model: "meta/muse-ember-1.1",
    messages: [...older, { role: "user", content: prompt }],
  });

  const compacted = [createSummaryMessage(text), ...recent];

  await db.transaction(async (tx) => {
    await tx.delete(messages).where(eq(messages.chatId, chatId));
    await tx
      .insert(messages)
      .values(compacted.map((message) => ({ chatId, message })));
  });

  return compacted;
};
