import { runAgent } from "@ned/agent";
import { createEnv } from "@t3-oss/env-core";
import { serve } from "bun";
import type { Context, Filter } from "grammy";
import { Bot, webhookCallback } from "grammy";
import type { Message } from "grammy/types";
import { z } from "zod";
import { createSender } from "./channel.ts";
import { env as channelEnv } from "./env.ts";

const env = createEnv({
  server: {
    TELEGRAM_USER_ID: z.coerce.number().int(),
    TELEGRAM_WEBHOOK_URL: z.url(),
    TELEGRAM_WEBHOOK_SECRET: z.string(),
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

const reply = async (ctx: Filter<Context, "message:text">) => {
  const sendTyping = () => ctx.replyWithChatAction("typing");

  await sendTyping();
  const typing = setInterval(sendTyping, typingRefreshMs);

  try {
    const { instructions, send } = createSender({
      name: "telegram",
      chatId: ctx.chat.id,
    });
    const result = await runAgent({
      chatId: "telegram",
      content: [
        {
          type: "text",
          text: `${contextOf(ctx.message)}\n\n${ctx.message.text}`,
        },
      ],
      channelInstructions: instructions,
    });

    if (result) {
      await send(result);
    }
  } catch (error) {
    await ctx.reply(`Error: ${errorText(error)}`);
  } finally {
    clearInterval(typing);
  }
};

const bot = new Bot(env.TELEGRAM_BOT_TOKEN);

bot.on("message:text", (ctx) => {
  if (ctx.from.id === env.TELEGRAM_USER_ID) {
    // Answer the webhook right away; Telegram resends updates that take too long.
    reply(ctx).catch(console.error);
  }
});

await bot.api.setWebhook(env.TELEGRAM_WEBHOOK_URL, {
  secret_token: env.TELEGRAM_WEBHOOK_SECRET,
});

serve({
  routes: {
    "/": {
      POST: webhookCallback(bot, "bun", {
        secretToken: env.TELEGRAM_WEBHOOK_SECRET,
      }),
    },
  },
});
