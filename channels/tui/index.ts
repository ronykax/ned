import { runAgentTUI } from "@ai-sdk/tui";
import { agent } from "@ned/agent";
import { sandboxSession } from "@ned/sandbox";

await runAgentTUI({
  title: "Ned",
  agent,
  sandbox: sandboxSession,
  reasoning: "full",
  responseStatistics: "outputTokenCount",
  tools: "full",
});
