import { runAgentTUI } from "@ai-sdk/tui";
import { ToolLoopAgent } from "ai";

const agent = new ToolLoopAgent({
  model: "openai/gpt-6.2-sol",
  reasoning: "low",
  instructions:
    "You are Ned, a helpful assistant. Give clear, concise answers.",
});

await runAgentTUI({ title: "Ned", agent });
