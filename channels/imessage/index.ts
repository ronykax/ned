import { parseWebhook } from "@photon-ai/api/2026-07-01";
import { createEnv } from "@t3-oss/env-core";
import type { UserContent } from "ai";
import { z } from "zod";
import { env as channelEnv } from "./env.ts";
import { respond } from "./respond.ts";
import type { channelSchema } from "./schema.ts";

const env = createEnv({
  server: {
    PHOTON_WEBHOOK_SECRET: z.string(),
  },
  extends: [channelEnv],
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});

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
        channel: {
          name: "imessage",
          senderId: receivedBy.id,
          spaceId: space.id,
        },
        content: [
          {
            type: "text",
            text: `<context>\nUSER: ${sentBy.handle}\n</context>\n\n${content.text}`,
          },
        ],
      });
    }

    return new Response();
  },
  queue: async ({ messages }) => {
    await Promise.all(
      messages.map(({ body }) => respond(body.channel, body.content))
    );
  },
} satisfies ExportedHandler<
  Env,
  {
    channel: z.infer<typeof channelSchema>;
    content: Exclude<UserContent, string>;
  }
>;
