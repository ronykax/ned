# Ned

Rony's personal agent.

## Index

- **AI SDK:** `ai-sdk` skill

## Rules

- Do not read `.env` files. Assume that the environment variables in each package's `.env.example` are already set.
- Use each library the way its own docs recommend. Do AI SDK things the AI SDK way.
- Write code that is clean and conventional enough to explain itself, so it doesn't need comments. When code needs a comment to be understood, rename or restructure the code first. Only comment a real gotcha the code can't show, like a quirk of an outside API or a race condition. Never comment what a line does.
- Prefer a `package.json` script over the bare command it wraps.

## Ultracite

Ultracite provides an opinionated config for linting and formatting. This project uses it with Biome. Lint through the root scripts rather than calling Ultracite yourself:

- `bun lint`: lint without changing files
- `bun lint:fix`: lint and apply fixes

Both pass file paths and other options through to Biome.
