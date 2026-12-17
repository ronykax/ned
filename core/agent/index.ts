import type { ChannelTarget } from "@ned/channels";
import { sandboxSession } from "@ned/sandbox";
import { appendToChat, loadChat, saveChatChannel } from "@ned/storage/chats";
import type {
  Experimental_Steering,
  StreamTextTransform,
  UserContent,
  UserModelMessage,
} from "ai";
import { experimental_createSteering, ToolLoopAgent } from "ai";
import { z } from "zod";
import { compact } from "./compaction.ts";
import instructions from "./instructions.md" with { type: "text" };
import { bash } from "./tools/bash.ts";
import { edit } from "./tools/edit.ts";
import { read } from "./tools/read.ts";
import { sendFile } from "./tools/send-file.ts";
import { write } from "./tools/write.ts";
import { fillTemplate } from "./utils.ts";

const MEMORY_INDEX_PATH = "memory/INDEX.md";

const timeFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
  timeZoneName: "short",
});

const steerings = new Map<string, Experimental_Steering>();

const agent = new ToolLoopAgent({
  model: "meta/muse-ember-1.1",
  reasoning: "high",
  callOptionsSchema: z.object({
    chatId: z.string(),
    channelInstructions: z.string().optional(),
  }),
  tools: {
    bash,
    read,
    write,
    edit,
    send_file: sendFile,
  },
  providerOptions: { gateway: { caching: "auto" } },
  prepareCall: async ({ options, ...settings }) => {
    const indexFile = await sandboxSession.readTextFile({
      path: MEMORY_INDEX_PATH,
    });

    const sections = [
      fillTemplate(instructions, { chatId: options.chatId }),
      options.channelInstructions,
      indexFile,
    ]
      .map((section) => section?.trim())
      .filter((section): section is string => Boolean(section));

    return {
      ...settings,
      instructions: sections.map((content) => ({
        role: "system" as const,
        content,
      })),
    };
  },
});

export type AgentTransform = StreamTextTransform<typeof agent.tools>;

export const runAgent = async ({
  chatId,
  content,
  channel,
  channelInstructions,
  transform,
}: {
  chatId: string;
  content: Exclude<UserContent, string>;
  channel?: ChannelTarget;
  channelInstructions?: string;
  transform?: AgentTransform;
}) => {
  if (channel) {
    await saveChatChannel(chatId, channel);
  }

  const userMessage: UserModelMessage = {
    role: "user",
    content: [
      { type: "text", text: `<time>${timeFormat.format(new Date())}</time>` },
      ...content,
    ],
  };

  const outcome = await steerings.get(chatId)?.steer(userMessage);

  if (outcome?.type === "delivered") {
    return;
  }

  const steering = experimental_createSteering();
  steerings.set(chatId, steering);

  await appendToChat(chatId, [userMessage]);

  return agent.stream({
    messages: await compact({
      chatId,
      history: await loadChat(chatId),
    }),
    options: { chatId, channelInstructions },
    experimental_sandbox: sandboxSession,
    experimental_steering: steering,
    experimental_transform: transform,
    onStepEnd: async (step) => {
      await appendToChat(chatId, [
        ...(step.experimental_steeringMessages ?? []),
        ...step.response.messages,
      ]);
    },
  });
};

export type AgentResult = NonNullable<Awaited<ReturnType<typeof runAgent>>>;

export interface ChannelSender {
  instructions?: string;
  send: (result: AgentResult) => Promise<void>;
  transform?: AgentTransform;
}
