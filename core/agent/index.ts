import { sandboxSession } from "@ned/sandbox";
import { bash } from "@ned/sandbox/tools/bash";
import { edit } from "@ned/sandbox/tools/edit";
import { read } from "@ned/sandbox/tools/read";
import { write } from "@ned/sandbox/tools/write";
import { ToolLoopAgent } from "ai";

export const agent = new ToolLoopAgent({
  model: "meta/muse-ember-1.1",
  reasoning: "high",
  instructions: `# Instructions

You are Ned, a helpful assistant. Give clear, concise answers.

## Sandbox

${sandboxSession.description}`,
  tools: { bash, read, write, edit },
});
