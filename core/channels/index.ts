import { z } from "zod";

export const discordTarget = z.union([
  z.object({
    name: z.literal("discord"),
    channelId: z.string().describe("The Discord channel ID to post in."),
  }),
  z.object({
    name: z.literal("discord"),
    userId: z.string().describe("The Discord user ID to send a DM to."),
  }),
]);

export const imessageTarget = z.object({
  name: z.literal("imessage"),
  spaceId: z.string().describe("The iMessage space ID to post in."),
  senderId: z.string().describe("The ID of your own iMessage user."),
});

export const channelTarget = z.union([discordTarget, imessageTarget]);

export type DiscordTarget = z.infer<typeof discordTarget>;
export type ImessageTarget = z.infer<typeof imessageTarget>;
export type ChannelTarget = z.infer<typeof channelTarget>;
