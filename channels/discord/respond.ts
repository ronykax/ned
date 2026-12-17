import { basename } from "node:path";
import { runAgent } from "@ned/agent";
import type { UserContent } from "ai";
import { smoothStream } from "ai";
import { REST, Routes } from "discord.js";
import type { z } from "zod";
import { env } from "./env.ts";
import type { channelSchema } from "./schema.ts";

const paragraphBreak = /\n\s*\n/u;

const rest = new REST().setToken(env.DISCORD_TOKEN);

export const respond = async (
  channel: z.infer<typeof channelSchema>,
  content: Exclude<UserContent, string>
) => {
  const { channelId } = channel;
  const route = Routes.channelMessages(channelId);

  await rest.post(Routes.channelTyping(channelId));
  // Discord hides the typing indicator after 10 seconds.
  const typing = setInterval(
    () => rest.post(Routes.channelTyping(channelId)),
    9000
  );

  try {
    const result = await runAgent({
      channel,
      content,
      transform: smoothStream({ chunking: paragraphBreak, delayInMs: null }),
    });

    if (!result) {
      return;
    }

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
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await rest.post(route, { body: { content: `Error: ${message}` } });
  } finally {
    clearInterval(typing);
  }
};
