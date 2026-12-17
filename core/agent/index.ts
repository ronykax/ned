import type { Channel } from "@ned/channels/schema";
import { channelSchema } from "@ned/channels/schema";
import { db } from "@ned/db";
import { messages } from "@ned/db/schema";
import { sandboxSession } from "@ned/sandbox";
import type {
  Experimental_Steering,
  ModelMessage,
  StreamTextTransform,
  UserContent,
  UserModelMessage,
} from "ai";
import { experimental_createSteering, ToolLoopAgent } from "ai";
import { and, asc, eq, gt } from "drizzle-orm";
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
    channel: channelSchema,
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
    const indexFile = await sandboxSession.readTextFile({
      path: "memory/INDEX.md",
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
      toolsContext: {
        create_job: { channel: options.channel },
      },
    };
  },
});

export const loadMessages = (chatId: string, afterId = 0) =>
  db
    .select({ id: messages.id, message: messages.message })
    .from(messages)
    .where(and(eq(messages.chatId, chatId), gt(messages.id, afterId)))
    .orderBy(asc(messages.id));

const appendMessages = async (chatId: string, newMessages: ModelMessage[]) => {
  if (newMessages.length > 0) {
    await db
      .insert(messages)
      .values(newMessages.map((message) => ({ chatId, message })));
  }
};

export const runAgent = async ({
  channel,
  content,
  channelInstructions,
  transform,
}: {
  channel: Channel;
  content: Exclude<UserContent, string>;
  channelInstructions?: string;
  transform?: StreamTextTransform<typeof agent.tools>;
}) => {
  const chatId = channel.name;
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
      history: (await loadMessages(chatId)).map(({ message }) => message),
    }),
    options: { channel, channelInstructions },
    experimental_sandbox: sandboxSession,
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
