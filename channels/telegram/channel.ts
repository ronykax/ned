import type { ChannelSender } from "@ned/agent/channels";
import { z } from "zod";
import { callTelegram } from "./api.ts";

export const target = z.object({
  name: z.literal("telegram"),
  chatId: z.number().describe("The Telegram chat ID to post in."),
});

export const sender = target.transform(
  ({ chatId }): ChannelSender => ({
    send: async (result) => {
      const text = await result.text;
      await callTelegram("sendMessage", { chat_id: chatId, text });
    },
  })
);
