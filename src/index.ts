import { runAgentTUI } from "@ai-sdk/tui";
import { ToolLoopAgent } from "ai";
import { bash } from "./sandbox/bash.ts";
import { edit } from "./sandbox/edit.ts";
import { sandbox } from "./sandbox/index.ts";
import { read } from "./sandbox/read.ts";
import { write } from "./sandbox/write.ts";

const agent = new ToolLoopAgent({
  model: "openai/gpt-6.2-sol",
  reasoning: "low",
  instructions:
    "You are Ned, a helpful assistant. Give clear, concise answers.",
  tools: { bash, read, write, edit },
});

await runAgentTUI({
  title: "Ned",
  agent,
  sandbox,
  reasoning: "full",
  responseStatistics: "outputTokenCount",
  tools: "full",
});
