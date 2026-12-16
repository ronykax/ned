import { z } from "zod";

export const discordTarget = z.object({
  name: z.literal("discord"),
  channelId: z.string(),
});

export const imessageTarget = z.object({
  name: z.literal("imessage"),
  spaceId: z.string(),
  senderId: z.string(),
});

export const channelTarget = z.discriminatedUnion("name", [
  discordTarget,
  imessageTarget,
]);

export type DiscordTarget = z.infer<typeof discordTarget>;
export type ImessageTarget = z.infer<typeof imessageTarget>;
export type ChannelTarget = z.infer<typeof channelTarget>;
