import { basename } from "node:path";
import type { ChannelSender } from "@ned/agent";
import type { ImessageTarget } from "@ned/channels";
import type { SendContent } from "@photon-ai/api/2026-07-01";
import { Photon } from "@photon-ai/api/2026-07-01";
import { smoothStream } from "ai";
import { env } from "./env.ts";
import instructions from "./instructions.md" with { type: "text" };

const blankLine = /\n\s*\n/u;

const photon = new Photon({
  headers: { Authorization: `Bearer ${env.PHOTON_API_KEY}` },
});

export const sendContent = (
  { spaceId, senderId }: ImessageTarget,
  content: SendContent
) =>
  photon.projects.sendMessage({
    path: { projectId: env.PHOTON_PROJECT_ID },
    body: { spaceId, senderId, content },
  });

export const sendText = (target: ImessageTarget, text: string) =>
  sendContent(target, { type: "text", format: "plain", text });

export const createSender = (target: ImessageTarget): ChannelSender => ({
  instructions,
  transform: smoothStream({ chunking: blankLine, delayInMs: null }),
  send: async (result) => {
    for await (const part of result.stream) {
      if (part.type === "text-delta" && part.text.trim()) {
        await sendText(target, part.text.trim());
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

        await sendContent(target, {
          type: "attachment",
          attachmentId: attachment.id,
        });
      }
    }
  },
});
