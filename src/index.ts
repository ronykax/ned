import { runAgentTUI } from "@ai-sdk/tui";
import { ToolLoopAgent } from "ai";
import { sandbox } from "./sandbox";
import { bash } from "./sandbox/tools/bash.ts";
import { edit } from "./sandbox/tools/edit.ts";
import { read } from "./sandbox/tools/read.ts";
import { write } from "./sandbox/tools/write.ts";

const agent = new ToolLoopAgent({
  model: "meta/muse-ember-1.1",
  reasoning: "high",
  instructions: `# Instructions\n\nYou are Ned, a helpful assistant. Give clear, concise answers.\n\n## Sandbox\n\n${sandbox.description}`,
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
