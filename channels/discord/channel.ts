import { basename } from "node:path";
import type { ChannelSender } from "@ned/agent/channels";
import { smoothStream } from "ai";
import { REST, Routes } from "discord.js";
import { z } from "zod";
import { env } from "./env.ts";

const blankLine = /\n\s*\n/u;

export const target = z.object({
  name: z.literal("discord"),
  channelId: z.string().describe("The Discord channel ID to post in."),
});

export const sender = target.transform(
  ({ channelId }): ChannelSender => ({
    transform: smoothStream({ chunking: blankLine, delayInMs: null }),
    send: async (result) => {
      const rest = new REST().setToken(env.DISCORD_TOKEN);
      const route = Routes.channelMessages(channelId);

      for await (const part of result.stream) {
        if (part.type === "text-delta" && part.text.trim()) {
          await rest.post(route, { body: { content: part.text.trim() } });
        }

        if (
          part.type === "tool-result" &&
          !part.dynamic &&
          part.toolName === "send_file"
        ) {
          const { path, uint8Array } = part.output;
          await rest.post(route, {
            files: [{ name: basename(path), data: uint8Array }],
          });
        }
      }
    },
  })
);
