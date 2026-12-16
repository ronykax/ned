import type { ChannelTarget } from "@ned/channels";
import { channelTarget } from "@ned/channels";
import { db } from "@ned/db";
import { messages } from "@ned/db/schema";
import { isSandboxRunning, sandboxSession } from "@ned/sandbox";
import type {
  Experimental_Steering,
  ModelMessage,
  StreamTextTransform,
  UserContent,
  UserModelMessage,
} from "ai";
import { experimental_createSteering, ToolLoopAgent } from "ai";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { compact } from "./compaction.ts";
import instructions from "./instructions.md" with { type: "text" };
import { bash } from "./tools/bash.ts";
import { createJob } from "./tools/create-job.ts";
import { deleteJob } from "./tools/delete-job.ts";
import { edit } from "./tools/edit.ts";
import { listJobs } from "./tools/list-jobs.ts";
import { read } from "./tools/read.ts";
import { sendFile } from "./tools/send-file.ts";
import { write } from "./tools/write.ts";

const MEMORY_INDEX_PATH = "/workspace/memory/INDEX.md";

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
    channel: channelTarget.optional(),
    channelInstructions: z.string().optional(),
  }),
  tools: {
    bash,
    read,
    write,
    edit,
    send_file: sendFile,
    create_job: createJob,
    delete_job: deleteJob,
    list_jobs: listJobs,
  },
  toolsContext: { create_job: {} },
  providerOptions: { gateway: { caching: "auto" } },
  prepareCall: async ({ options, ...settings }) => {
    const indexFile = await settings.experimental_sandbox?.readTextFile({
      path: MEMORY_INDEX_PATH,
    });

    const sections = [instructions, options.channelInstructions, indexFile]
      .map((section) => section?.trim())
      .filter((section): section is string => Boolean(section));

    return {
      ...settings,
      instructions: sections.map((content) => ({
        role: "system" as const,
        content,
      })),
      toolsContext: { create_job: { channel: options.channel } },
    };
  },
});

export const loadMessages = async (chatId: string) => {
  const rows = await db
    .select({ message: messages.message })
    .from(messages)
    .where(eq(messages.chatId, chatId))
    .orderBy(asc(messages.id));
  return rows.map((row) => row.message);
};

const appendMessages = async (chatId: string, newMessages: ModelMessage[]) => {
  if (newMessages.length > 0) {
    await db
      .insert(messages)
      .values(newMessages.map((message) => ({ chatId, message })));
  }
};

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

  await appendMessages(chatId, [userMessage]);

  return agent.stream({
    messages: await compact({
      chatId,
      history: await loadMessages(chatId),
    }),
    options: { channel, channelInstructions },
    experimental_sandbox: (await isSandboxRunning())
      ? sandboxSession
      : undefined,
    experimental_steering: steering,
    experimental_transform: transform,
    onStepEnd: async (step) => {
      await appendMessages(chatId, [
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
