import { runAgent } from "@ned/agent";
import type { ImessageTarget } from "@ned/channels";
import { parseWebhook } from "@photon-ai/api/2026-07-01";
import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";
import { createSender, sendContent, sendText } from "./channel.ts";
import { env as channelEnv } from "./env.ts";

const env = createEnv({
  server: {
    PHOTON_WEBHOOK_SECRET: z.string(),
  },
  extends: [channelEnv],
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});

interface IncomingText {
  target: ImessageTarget;
  text: string;
}

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const reply = async ({ target, text }: IncomingText) => {
  try {
    await sendContent(target, { type: "typing", active: true });

    const { instructions, transform, send } = createSender(target);
    const result = await runAgent({
      chatId: "imessage",
      content: [{ type: "text", text }],
      channel: target,
      channelInstructions: instructions,
      transform,
    });

    if (result) {
      await send(result);
    }
  } catch (error) {
    await sendText(target, `Error: ${errorText(error)}`);
  }
};

export default {
  fetch: async (request, { MESSAGES }) => {
    const event = parseWebhook(
      new Uint8Array(await request.arrayBuffer()),
      request.headers,
      { secret: env.PHOTON_WEBHOOK_SECRET }
    );

    if (
      event.unknown ||
      event.source !== "imessage.photon" ||
      event.type !== "message.received"
    ) {
      return new Response();
    }

    const { space, sentBy, receivedBy, content } = event.data.object;

    if (content.type === "text" && receivedBy) {
      await MESSAGES.send({
        target: {
          name: "imessage",
          spaceId: space.id,
          senderId: receivedBy.id,
        },
        text: `<context>\nSPACE ID: ${space.id}\nSENDER ID: ${receivedBy.id}\n\nUSER: ${sentBy.handle}\n</context>\n\n${content.text}`,
      });
    }

    return new Response();
  },
  queue: async ({ messages }) => {
    await Promise.all(messages.map(({ body }) => reply(body)));
  },
} satisfies ExportedHandler<Env, IncomingText>;
