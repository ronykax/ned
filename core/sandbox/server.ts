import { parseEnv } from "node:util";
import { createEnv } from "@t3-oss/env-core";
import { $, file, write } from "bun";
import { Elysia, t } from "elysia";
import { createStorage } from "unstorage";
import fsLiteDriver from "unstorage/drivers/fs-lite";
import { createStorageHandler } from "unstorage/server";
import { z } from "zod";

const env = createEnv({
  server: {
    SANDBOX_TOKEN: z.string(),
    SANDBOX_WORKSPACE: z.string(),
    SANDBOX_PORT: z.coerce.number(),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});

const secretNames = new Set(
  Object.keys(
    parseEnv(await file(new URL("../../.env", import.meta.url)).text())
  )
);

const commandEnv = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !secretNames.has(name))
);

process.chdir(env.SANDBOX_WORKSPACE);

const workspaceStorage = createStorage({
  driver: fsLiteDriver({ base: "." }),
});

const app = new Elysia({ serve: { idleTimeout: 0 } })
  .onRequest(({ request, status }) => {
    if (
      request.headers.get("authorization") !== `Bearer ${env.SANDBOX_TOKEN}`
    ) {
      return status(401);
    }
  })
  .mount("/storage", createStorageHandler(workspaceStorage))
  .post(
    "/run",
    async ({ body }) => {
      const { exitCode, stdout, stderr } = await $`bash -c ${body.command}`
        .cwd(body.workingDirectory ?? ".")
        .env({ ...commandEnv, ...body.env })
        .nothrow()
        .quiet();

      return {
        exitCode,
        stdout: stdout.toString(),
        stderr: stderr.toString(),
      };
    },
    {
      body: t.Object({
        command: t.String(),
        workingDirectory: t.Optional(t.String()),
        env: t.Optional(t.Record(t.String(), t.String())),
      }),
    }
  )
  .get(
    "/files",
    async ({ query, status }) => {
      const workspaceFile = file(query.path);

      if (!(await workspaceFile.exists())) {
        return status(404);
      }

      return workspaceFile.arrayBuffer();
    },
    { query: t.Object({ path: t.String() }) }
  )
  .put(
    "/files",
    async ({ query, body, status }) => {
      await write(query.path, body);

      return status(204);
    },
    {
      query: t.Object({ path: t.String() }),
      body: t.String(),
    }
  )
  .listen(env.SANDBOX_PORT);

export type App = typeof app;
