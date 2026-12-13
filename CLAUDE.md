# Ned

Rony's personal agent.

## Index

- **AI SDK:** `ai-sdk` skill

## Rules

- Do not read `.env` files. Assume that the environment variables in each package's `.env.example` are already set.
- Use each library the way its own docs recommend. Do AI SDK things the AI SDK way.
- Write code that is clean and conventional enough to explain itself, so it doesn't need comments. When code needs a comment to be understood, rename or restructure the code first. Only comment a real gotcha the code can't show, like a quirk of an outside API or a race condition. Never comment what a line does.

## Ultracite

Ultracite provides an opinionated config for linting and formatting. This project uses it with Biome.

- `bunx ultracite check`: lint without changing files
- `bunx ultracite fix`: lint and apply fixes

Both commands accept file paths and pass unknown options through to Biome.
