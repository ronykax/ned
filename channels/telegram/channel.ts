import type { ChannelSender } from "@ned/agent";
import type { TelegramTarget } from "@ned/channels";
import { Api } from "grammy";
import { env } from "./env.ts";

const api = new Api(env.TELEGRAM_BOT_TOKEN);

export const createSender = ({ chatId }: TelegramTarget): ChannelSender => ({
  send: async (result) => {
    await api.sendMessage(chatId, await result.text);
  },
});
