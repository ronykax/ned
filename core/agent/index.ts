import { sandboxSession } from "@ned/sandbox";
import { bash } from "@ned/sandbox/tools/bash";
import { edit } from "@ned/sandbox/tools/edit";
import { read } from "@ned/sandbox/tools/read";
import { write } from "@ned/sandbox/tools/write";
import type {
  Experimental_Steering,
  ModelMessage,
  UserContent,
  UserModelMessage,
} from "ai";
import { experimental_createSteering, ToolLoopAgent } from "ai";

const chats = new Map<string, ModelMessage[]>();
const steerings = new Map<string, Experimental_Steering>();

const agent = new ToolLoopAgent({
  model: "anthropic/claude-haiku-5.5",
  reasoning: "high",
  instructions: `# Instructions

You are Ned, a helpful assistant. Give clear, concise answers.

## Sandbox

${sandboxSession.description}`,
  tools: { bash, read, write, edit },
  providerOptions: { gateway: { caching: "auto" } },
});

export const runAgent = async ({
  chatId,
  content,
}: {
  chatId: string;
  content: UserContent;
}) => {
  const userMessage: UserModelMessage = { role: "user", content };
  const outcome = await steerings.get(chatId)?.steer(userMessage);

  if (outcome?.type === "delivered") {
    return;
  }

  const steering = experimental_createSteering();
  steerings.set(chatId, steering);

  const messages: ModelMessage[] = [...(chats.get(chatId) ?? []), userMessage];
  chats.set(chatId, messages);

  return agent.stream({
    messages,
    experimental_sandbox: sandboxSession,
    experimental_steering: steering,
    onStepEnd: (step) => {
      chats.set(chatId, [
        ...(chats.get(chatId) ?? []),
        ...(step.experimental_steeringMessages ?? []),
        ...step.response.messages,
      ]);
    },
  });
};
