import { runAgent } from "@ned/agent";
import type { DiscordTarget } from "@ned/channels";
import { createEnv } from "@t3-oss/env-core";
import type { Message } from "discord.js";
import { Client, Events, GatewayIntentBits } from "discord.js";
import { z } from "zod";
import { createSender } from "./channel.ts";
import { env as channelEnv } from "./env.ts";

const env = createEnv({
  server: {
    DISCORD_USER_ID: z.string(),
  },
  extends: [channelEnv],
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});

const contextOf = (message: Message<true>) => `<context>
GUILD: ${message.guild.name} (${message.guildId})
CHANNEL: #${message.channel.name} (${message.channelId})

USER: ${message.member?.displayName ?? message.author.displayName} (${message.author.username})
USER ID: ${message.author.id}
</context>`;

// Discord hides the typing indicator after 10 seconds.
const typingRefreshMs = 9000;

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.on(Events.MessageCreate, async (message) => {
  if (!message.inGuild() || message.author.id !== env.DISCORD_USER_ID) {
    return;
  }

  await message.channel.sendTyping();
  const typing = setInterval(
    () => message.channel.sendTyping(),
    typingRefreshMs
  );

  try {
    const channel: DiscordTarget = {
      name: "discord",
      channelId: message.channelId,
    };
    const { instructions, transform, send } = createSender(channel);
    const result = await runAgent({
      chatId: "discord",
      content: [
        { type: "text", text: `${contextOf(message)}\n\n${message.content}` },
      ],
      channel,
      channelInstructions: instructions,
      transform,
    });

    if (result) {
      await send(result);
    }
  } catch (error) {
    await message.channel.send(`Error: ${errorText(error)}`);
  } finally {
    clearInterval(typing);
  }
});

await client.login(env.DISCORD_TOKEN);

console.log(`
▄▄  ▄▄ ▄▄▄▄▄ ▄▄▄▄
███▄██ ██▄▄  ██▀██
██ ▀██ ██▄▄▄ ████▀
\n`);
