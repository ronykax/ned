import type { AgentResult } from "@ned/agent";
import { REST, Routes } from "discord.js";
import { z } from "zod";

export const target = z.object({
  name: z.literal("discord"),
  channelId: z.string().describe("The Discord channel ID to post in."),
});

export const sender = target.transform(
  ({ channelId }) =>
    async (result: AgentResult) => {
      const content = await result.text;

      await new REST()
        .setToken(process.env.DISCORD_TOKEN as string)
        .post(Routes.channelMessages(channelId), { body: { content } });
    }
);
