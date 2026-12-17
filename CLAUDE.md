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

### Drizzle

- Never edit files in `core/db/migrations/` by hand. This includes the SQL migrations, the `meta/` snapshots, and `_journal.json`. Hand edits break the next `bun run db:generate`.
- To change the database, edit the TypeScript schema, then run `bun run db:generate` and `bun run db:migrate`.
- If a migration is wrong, fix the schema and generate the migration again. Do NOT patch the SQL.
- For SQL that the schema cannot express, such as `CREATE EXTENSION`, run `bun run db:generate -- --custom --name=<name>`. Write SQL only in the new file that this command creates. Do not change that file after you apply it.

### Chats

Each channel builds a channel config: its `name` plus the IDs it needs to reply, such as `{ name: "discord", channelId }`. The `name` is the chat ID. Each channel exports the zod schema of its config from `schema.ts`, and `@ned/channels/schema` combines them into `channelSchema` and `Channel`. Each channel exports `respond(channel, text)` from `respond.ts` and gives the config to `runAgent`. Each job stores that config in `channel`, and the scheduler gives it to `respond` from `@ned/channels`, which calls the channel that `name` names.

## Ultracite

Ultracite provides an opinionated config for linting and formatting. This project uses it with Biome. Lint through the root scripts rather than calling Ultracite yourself:

- `bun run lint`: lint without changing files
- `bun run lint:fix`: lint and apply fixes

Both pass file paths and other options through to Biome.
