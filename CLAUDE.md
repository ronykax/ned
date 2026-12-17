# Ned

Rony's personal agent.

## Rules

- Do not read the root `.env` file. Assume that the environment variables in `.env.example` are already set.
- Use each library the way its own docs recommend. Do AI SDK things the AI SDK way.
- Write code that is clean and conventional enough to explain itself, so it doesn't need comments. When code needs a comment to be understood, rename or restructure the code first. Only comment a real gotcha the code can't show, like a quirk of an outside API or a race condition. Never comment what a line does.
- Prefer a `package.json` script over the bare command it wraps.

### Environment variables

- Validate environment variables with `@t3-oss/env-core`. Each package keeps its schema in its own `env.ts`.
- A module that other packages import must validate only the variables it uses. A missing variable stops every process that imports the module.
- Validate variables that only an entry point uses in that entry point, and add the package schema with `extends`.
- Add each new variable to `.env.example`.

### Storage

Chats and jobs are JSON files in the sandbox workspace. Each chat has a folder, `chats/<chat-id>/`, that holds its history in `messages.json`, the place to send its replies in `channel.json`, and its jobs as `<name>.job.json`. The sandbox server serves the workspace with unstorage, and `@ned/storage` reads and writes it over HTTP. Each file is checked with its Zod schema when it is read.

- To change the layout of a stored file, update its Zod schema, then add a migration to the end of the list in `core/storage/migrations.ts`: a unique `name` and an `up` function that rewrites the existing files. Apply it with `bun run storage:apply-migration`.
- Write migrations against the raw stored data. Do not import the current schemas into a migration, because they change after the migration is written.
- Do not change a migration after you apply it. `migrations.json` in the workspace records the migrations that ran.

## Ultracite

Ultracite provides an opinionated config for linting and formatting. This project uses it with Biome. Lint through the root scripts rather than calling Ultracite yourself:

- `bun run lint`: lint without changing files
- `bun run lint:fix`: lint and apply fixes

Both pass file paths and other options through to Biome.
