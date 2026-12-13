# Ned

Ned is my personal agent, rebuilt for the 293728th time.

## Layout

This is a Bun workspace.

| Folder         | Package        | Purpose                                                 |
| -------------- | -------------- | ------------------------------------------------------- |
| `core/agent`   | `@ned/agent`   | `agent`: model, instructions and tools.                 |
| `core/sandbox` | `@ned/sandbox` | `sandboxSession` and the bash, read, write, edit tools. |
| `channels/tui` | `@ned/tui`     | Terminal UI channel.                                    |

Ned has one sandbox. Each channel is a separate process that connects to it.

## Setup

Each channel has its own `.env.example`. Bun loads the `.env` file in the channel folder when the channel starts. In production, set the variables in the environment.

```sh
bun install
cp channels/tui/.env.example channels/tui/.env # SANDBOX_WORKSPACE must be an existing folder, as an absolute path
```

## Scripts

| Command         | Action                   |
| --------------- | ------------------------ |
| `bun tui`       | Start the terminal UI.   |
| `bun typecheck` | Type-check all packages. |
| `bun lint`      | Lint and format check.   |
| `bun lint:fix`  | Lint and format fix.     |

## Add a channel

1. Create `channels/<name>/package.json` with the name `@ned/<name>`, a dependency on `@ned/agent` and `@ned/sandbox` (`"workspace:*"`). Add a `.env.example` with the variables the channel needs.
2. In `index.ts`, import `agent` and `sandboxSession`, then pass `sandboxSession` as `experimental_sandbox` to `agent.generate()` or `agent.stream()`.
3. Add a root script: `"<name>": "bun --cwd channels/<name> ."`.
4. Run `bun install`.

Put external dependency versions in the `catalog` in the root `package.json`, and use `"catalog:"` in the packages.

## Todo

- Executor MCP
- MCP Events
- Compaction
- Jobs
- CLAUDE.md
