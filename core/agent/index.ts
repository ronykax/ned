import { db } from "@ned/db";
import { chats } from "@ned/db/schema";
import { sandboxSession } from "@ned/sandbox";
import type {
  Experimental_Steering,
  ModelMessage,
  StreamTextTransform,
  UserContent,
  UserModelMessage,
} from "ai";
import { experimental_createSteering, ToolLoopAgent } from "ai";
import { eq } from "drizzle-orm";
import { createJob } from "./tools/create-job.ts";
import { deleteJob } from "./tools/delete-job.ts";
import { edit } from "./tools/edit.ts";
import { getTime } from "./tools/get-time.ts";
import { listJobs } from "./tools/list-jobs.ts";
import { read } from "./tools/read.ts";
import { run } from "./tools/run.ts";
import { sendFile } from "./tools/send-file.ts";
import { write } from "./tools/write.ts";
import { requireSandbox } from "./utils.ts";

const MEMORY_INDEX_PATH = "/workspace/memory/INDEX.md";

const steerings = new Map<string, Experimental_Steering>();

const instructions = `# Instructions

You are Ned, a helpful assistant. Give clear, concise answers.

## Sandbox

${sandboxSession.description}`;

const agent = new ToolLoopAgent({
  model: "anthropic/claude-haiku-5.5",
  reasoning: "high",
  instructions,
  tools: {
    run,
    read,
    write,
    edit,
    send_file: sendFile,
    create_job: createJob,
    delete_job: deleteJob,
    list_jobs: listJobs,
    get_time: getTime,
  },
  providerOptions: { gateway: { caching: "auto" } },
  prepareCall: async (settings) => {
    const sandbox = requireSandbox(settings.experimental_sandbox);
    const indexFile = await sandbox.readTextFile({ path: MEMORY_INDEX_PATH });

    return {
      ...settings,
      instructions: indexFile
        ? `${instructions}\n\n## Memory\n\nContents of ${MEMORY_INDEX_PATH}:\n\n\`\`\`\n${indexFile}\n\`\`\``
        : instructions,
    };
  },
});

export const loadMessages = async (chatId: string) => {
  const chat = await db
    .select()
    .from(chats)
    .where(eq(chats.channel, chatId))
    .get();
  return chat?.messages ?? [];
};

const appendMessages = async (chatId: string, newMessages: ModelMessage[]) => {
  const messages = [...(await loadMessages(chatId)), ...newMessages];
  await db
    .insert(chats)
    .values({ channel: chatId, messages })
    .onConflictDoUpdate({ target: chats.channel, set: { messages } });
  return messages;
};

export type AgentTransform = StreamTextTransform<typeof agent.tools>;

export const runAgent = async ({
  chatId,
  content,
  transform,
}: {
  chatId: string;
  content: UserContent;
  transform?: AgentTransform;
}) => {
  const userMessage: UserModelMessage = { role: "user", content };
  const outcome = await steerings.get(chatId)?.steer(userMessage);

  if (outcome?.type === "delivered") {
    return;
  }

  const steering = experimental_createSteering();
  steerings.set(chatId, steering);

  const messages = await appendMessages(chatId, [userMessage]);

  return agent.stream({
    messages,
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

export type AgentResult = NonNullable<Awaited<ReturnType<typeof runAgent>>>;
