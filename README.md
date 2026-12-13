# Ned

A personal agent.

## Todo

- Executor MCP
- MCP Events
- Compaction
- Jobs
- CLAUDE.md
- Caching

  ```ts
  const result = await ToolLoopAgent({
    model: "meta/muse-ember-1.1", // same model for the full chat
    system: "You are a helpful assistant.", // never change
    messages, // only add to the end
    providerOptions: { gateway: { caching: "auto" } }, // this
  });
  ```
