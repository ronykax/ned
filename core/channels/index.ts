import { z } from "zod";

export const discordTarget = z.object({
  name: z.literal("discord"),
  channelId: z.string().describe("The Discord channel ID to post in."),
});

export const telegramTarget = z.object({
  name: z.literal("telegram"),
  chatId: z.number().describe("The Telegram chat ID to post in."),
});

export const channelTarget = z.discriminatedUnion("name", [
  discordTarget,
  telegramTarget,
]);

export type DiscordTarget = z.infer<typeof discordTarget>;
export type TelegramTarget = z.infer<typeof telegramTarget>;
export type ChannelTarget = z.infer<typeof channelTarget>;
