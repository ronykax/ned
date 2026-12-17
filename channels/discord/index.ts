import { createEnv } from "@t3-oss/env-core";
import type { Message } from "discord.js";
import { Client, Events, GatewayIntentBits, Partials } from "discord.js";
import { z } from "zod";
import { env as channelEnv } from "./env.ts";
import { respond } from "./respond.ts";

const env = createEnv({
  server: {
    DISCORD_USER_ID: z.string(),
  },
  extends: [channelEnv],
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});

const contextOf = (message: Message) => {
  const place = message.inGuild()
    ? `GUILD: ${message.guild.name} (${message.guildId})\nCHANNEL: #${message.channel.name} (${message.channelId})`
    : "CHANNEL: Direct messages";

  return `<context>
${place}

USER: ${message.member?.displayName ?? message.author.displayName} (${message.author.username})
USER ID: ${message.author.id}
</context>`;
};

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel],
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.id === env.DISCORD_USER_ID) {
    await respond({ name: "discord", channelId: message.channelId }, [
      {
        type: "text",
        text: `${contextOf(message)}\n\n${message.content}`,
      },
    ]);
  }
});

await client.login(env.DISCORD_TOKEN);

console.log(`
▄▄  ▄▄ ▄▄▄▄▄ ▄▄▄▄
███▄██ ██▄▄  ██▀██
██ ▀██ ██▄▄▄ ████▀
\n`);
