import type { ChannelSender } from "@ned/agent";
import type { TelegramTarget } from "@ned/channels";
import { Api } from "grammy";
import { env } from "./env.ts";
import instructions from "./instructions.md" with { type: "text" };

const api = new Api(env.TELEGRAM_BOT_TOKEN);

export const createSender = ({ chatId }: TelegramTarget): ChannelSender => ({
  instructions,
  send: async (result) => {
    await api.sendMessage(chatId, await result.text);
  },
});
