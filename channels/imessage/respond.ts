import { basename } from "node:path";
import { runAgent } from "@ned/agent";
import type { SendContent } from "@photon-ai/api/2026-07-01";
import { Photon } from "@photon-ai/api/2026-07-01";
import type { UserContent } from "ai";
import { smoothStream } from "ai";
import type { z } from "zod";
import { env } from "./env.ts";
import instructions from "./instructions.md" with { type: "text" };
import type { channelSchema } from "./schema.ts";

const paragraphBreak = /\n\s*\n/u;

const photon = new Photon({
  headers: { Authorization: `Bearer ${env.PHOTON_API_KEY}` },
});

export const respond = async (
  channel: z.infer<typeof channelSchema>,
  content: Exclude<UserContent, string>
) => {
  const send = (message: SendContent) =>
    photon.projects.sendMessage({
      path: { projectId: env.PHOTON_PROJECT_ID },
      body: {
        senderId: channel.senderId,
        spaceId: channel.spaceId,
        content: message,
      },
    });

  try {
    await send({ type: "typing", active: true });

    const result = await runAgent({
      channel,
      content,
      channelInstructions: instructions,
      transform: smoothStream({ chunking: paragraphBreak, delayInMs: null }),
    });

    if (!result) {
      return;
    }

    for await (const part of result.stream) {
      if (part.type === "text-delta" && part.text.trim()) {
        await send({ type: "text", format: "plain", text: part.text.trim() });
      }

      if (
        part.type === "tool-result" &&
        !part.dynamic &&
        part.toolName === "send_file"
      ) {
        const { path, mediaType, uint8Array } = part.output;
        const attachment = await photon.projects.uploadAttachment({
          path: { projectId: env.PHOTON_PROJECT_ID },
          body: new File([uint8Array], basename(path), { type: mediaType }),
        });

        await send({ type: "attachment", attachmentId: attachment.id });
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await send({ type: "text", format: "plain", text: `Error: ${message}` });
  }
};
