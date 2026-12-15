import type { Message, Update } from "@grammyjs/types";
import { runAgent } from "@ned/agent";
import { createEnv } from "@t3-oss/env-core";
import { serve } from "bun";
import { z } from "zod";
import { callTelegram } from "./api.ts";
import { env as channelEnv } from "./env.ts";

const env = createEnv({
  server: {
    TELEGRAM_USER_ID: z.coerce.number().int(),
    TELEGRAM_WEBHOOK_URL: z.url(),
    TELEGRAM_WEBHOOK_SECRET: z.string(),
    PORT: z.coerce.number().int().positive().default(3000),
  },
  extends: [channelEnv],
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});

// Telegram hides the typing indicator after 5 seconds.
const typingRefreshMs = 4000;

const contextOf = ({ chat, from }: Message) => `<context>
CHAT: ${chat.title ?? "Private chat"} (${chat.id})

USER: ${from?.first_name} (${from?.username})
USER ID: ${from?.id}
</context>`;

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const reply = async (message: Message) => {
  const chatId = message.chat.id;
  const sendTyping = () =>
    callTelegram("sendChatAction", { chat_id: chatId, action: "typing" });

  await sendTyping();
  const typing = setInterval(sendTyping, typingRefreshMs);

  try {
    const result = await runAgent({
      chatId: "telegram",
      content: [
        { type: "text", text: `${contextOf(message)}\n\n${message.text}` },
      ],
    });

    if (result) {
      await callTelegram("sendMessage", {
        chat_id: chatId,
        text: await result.text,
      });
    }
  } catch (error) {
    await callTelegram("sendMessage", {
      chat_id: chatId,
      text: `Error: ${errorText(error)}`,
    });
  } finally {
    clearInterval(typing);
  }
};

await callTelegram("setWebhook", {
  url: env.TELEGRAM_WEBHOOK_URL,
  secret_token: env.TELEGRAM_WEBHOOK_SECRET,
});

serve({
  port: env.PORT,
  routes: {
    "/": {
      POST: async (request) => {
        const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");

        if (secret !== env.TELEGRAM_WEBHOOK_SECRET) {
          return new Response(null, { status: 401 });
        }

        const { message } = (await request.json()) as Update;

        if (message?.text && message.from?.id === env.TELEGRAM_USER_ID) {
          // Answer the webhook right away; Telegram resends updates that take too long.
          reply(message).catch(console.error);
        }

        return new Response();
      },
    },
  },
});
