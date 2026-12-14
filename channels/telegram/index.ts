import type { Message, Update } from "@grammyjs/types";
import { runAgent } from "@ned/agent";
import { serve } from "bun";
import { callTelegram } from "./api.ts";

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
  url: process.env.TELEGRAM_WEBHOOK_URL as string,
  secret_token: process.env.TELEGRAM_WEBHOOK_SECRET,
});

serve({
  routes: {
    "/": {
      POST: async (request) => {
        const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");

        if (secret !== process.env.TELEGRAM_WEBHOOK_SECRET) {
          return new Response(null, { status: 401 });
        }

        const { message } = (await request.json()) as Update;

        if (
          message?.text &&
          message.from?.id === Number(process.env.TELEGRAM_USER_ID)
        ) {
          // Answer the webhook right away; Telegram resends updates that take too long.
          reply(message).catch(console.error);
        }

        return new Response();
      },
    },
  },
});
