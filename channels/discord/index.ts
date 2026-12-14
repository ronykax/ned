import { runAgent } from "@ned/agent";
import { smoothStream } from "ai";
import type { Message } from "discord.js";
import { Client, Events, GatewayIntentBits } from "discord.js";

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
  if (!message.inGuild() || message.author.id !== process.env.DISCORD_USER_ID) {
    return;
  }

  await message.channel.sendTyping();
  const typing = setInterval(
    () => message.channel.sendTyping(),
    typingRefreshMs
  );

  try {
    const result = await runAgent({
      chatId: "discord",
      content: [
        { type: "text", text: `${contextOf(message)}\n\n${message.content}` },
      ],
      transform: smoothStream({ chunking: "line", delayInMs: null }),
    });

    for await (const line of result?.textStream ?? []) {
      const content = line.trim();
      if (content) {
        await message.channel.send(content);
      }
    }
  } catch (error) {
    await message.channel.send(`Error: ${errorText(error)}`);
  } finally {
    clearInterval(typing);
  }
});

await client.login();

console.log(`
▄▄  ▄▄ ▄▄▄▄▄ ▄▄▄▄
███▄██ ██▄▄  ██▀██
██ ▀██ ██▄▄▄ ████▀
\n`);
