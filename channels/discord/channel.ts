import { basename } from "node:path";
import type { ChannelSender } from "@ned/agent";
import type { DiscordTarget } from "@ned/channels";
import { smoothStream } from "ai";
import type { APIChannel } from "discord.js";
import { REST, Routes } from "discord.js";
import { env } from "./env.ts";

const blankLine = /\n\s*\n/u;

const rest = new REST().setToken(env.DISCORD_TOKEN);

const channelIdOf = async (target: DiscordTarget) => {
  if ("channelId" in target) {
    return target.channelId;
  }

  const dm = (await rest.post(Routes.userChannels(), {
    body: { recipient_id: target.userId },
  })) as APIChannel;

  return dm.id;
};

export const createSender = (target: DiscordTarget): ChannelSender => ({
  transform: smoothStream({ chunking: blankLine, delayInMs: null }),
  send: async (result) => {
    const route = Routes.channelMessages(await channelIdOf(target));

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
});
