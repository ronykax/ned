import { once } from "node:events";
import { stat } from "node:fs/promises";
import { posix, resolve } from "node:path";
import { PassThrough } from "node:stream";
import { createEnv } from "@t3-oss/env-core";
import Docker from "dockerode";
import { Elysia, t } from "elysia";
import { createStorage } from "unstorage";
import fsLiteDriver from "unstorage/drivers/fs-lite";
import { createStorageHandler } from "unstorage/server";
import { z } from "zod";

export type RunEvent =
  | { stdout: string }
  | { stderr: string }
  | { exitCode: number };

const CONTAINER_NAME = "ned-sandbox";
const IMAGE = "ghcr.io/ronykax/ned/sandbox:latest";
const WORKING_DIRECTORY = "/workspace";
const HEARTBEAT_INTERVAL_MS = 5000;

const env = createEnv({
  server: {
    SANDBOX_TOKEN: z.string(),
    SANDBOX_WORKSPACE: z.string(),
    SANDBOX_PORT: z.coerce.number(),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});

const hostWorkspace = resolve(env.SANDBOX_WORKSPACE);
const workspaceStats = await stat(hostWorkspace).catch(() => null);

if (!workspaceStats?.isDirectory()) {
  throw new Error(`SANDBOX_WORKSPACE is not a folder: ${hostWorkspace}`);
}

const workspaceStorage = createStorage({
  driver: fsLiteDriver({ base: hostWorkspace }),
});

const docker = new Docker();
const container = docker.getContainer(CONTAINER_NAME);
const containerInfo = await container.inspect().catch(() => null);

if (!containerInfo) {
  const pullProgress = await docker.pull(IMAGE);

  await new Promise((resolvePull, rejectPull) => {
    docker.modem.followProgress(pullProgress, (error, output) =>
      error ? rejectPull(error) : resolvePull(output)
    );
  });

  await docker.createContainer({
    name: CONTAINER_NAME,
    Image: IMAGE,
    Cmd: ["sleep", "infinity"],
    WorkingDir: WORKING_DIRECTORY,
    HostConfig: { Binds: [`${hostWorkspace}:${WORKING_DIRECTORY}`] },
  });
}

if (!containerInfo?.State.Running) {
  await container.start();
}

interface ExecOptions {
  env?: Record<string, string>;
  onStderr?: (chunk: Buffer) => void;
  onStdout?: (chunk: Buffer) => void;
  stdin?: Uint8Array;
  workingDirectory?: string;
}

const execInContainer = async (
  command: string[],
  {
    env: commandEnv = {},
    onStderr,
    onStdout,
    stdin,
    workingDirectory,
  }: ExecOptions
) => {
  const exec = await container.exec({
    Cmd: command,
    WorkingDir: workingDirectory,
    Env: Object.entries(commandEnv).map(([name, value]) => `${name}=${value}`),
    AttachStdin: stdin !== undefined,
    AttachStdout: true,
    AttachStderr: true,
  });

  const stream = await exec.start({ hijack: true, stdin: stdin !== undefined });
  const stdout = new PassThrough().on("data", (chunk) => onStdout?.(chunk));
  const stderr = new PassThrough().on("data", (chunk) => onStderr?.(chunk));

  docker.modem.demuxStream(stream, stdout, stderr);

  if (stdin) {
    stream.end(stdin);
  }

  await once(stream, "end");

  const { ExitCode } = await exec.inspect();

  return ExitCode ?? -1;
};

new Elysia()
  .onRequest(({ request, status }) => {
    if (
      request.headers.get("authorization") !== `Bearer ${env.SANDBOX_TOKEN}`
    ) {
      return status(401);
    }
  })
  .get("/health", ({ status }) => status(204))
  .mount("/storage", createStorageHandler(workspaceStorage))
  .post(
    "/run",
    ({ body }) => {
      const stdoutDecoder = new TextDecoder();
      const stderrDecoder = new TextDecoder();
      let heartbeat: Timer;
      let isOpen = true;

      const output = new ReadableStream<string>({
        async start(controller) {
          const sendLine = (line: string) => {
            if (isOpen) {
              controller.enqueue(`${line}\n`);
            }
          };

          const sendEvent = (event: RunEvent) =>
            sendLine(JSON.stringify(event));

          heartbeat = setInterval(sendLine, HEARTBEAT_INTERVAL_MS, "");

          try {
            const exitCode = await execInContainer(
              ["bash", "-c", body.command],
              {
                env: body.env,
                workingDirectory: posix.resolve(
                  WORKING_DIRECTORY,
                  body.workingDirectory ?? "."
                ),
                onStdout: (chunk) =>
                  sendEvent({
                    stdout: stdoutDecoder.decode(chunk, { stream: true }),
                  }),
                onStderr: (chunk) =>
                  sendEvent({
                    stderr: stderrDecoder.decode(chunk, { stream: true }),
                  }),
              }
            );

            sendEvent({ exitCode });

            if (isOpen) {
              controller.close();
            }
          } catch (error) {
            if (isOpen) {
              controller.error(error);
            }
          } finally {
            clearInterval(heartbeat);
          }
        },

        cancel() {
          isOpen = false;
          clearInterval(heartbeat);
        },
      });

      return new Response(output.pipeThrough(new TextEncoderStream()), {
        headers: { "content-type": "application/x-ndjson" },
      });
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
      const chunks: Buffer[] = [];

      const exitCode = await execInContainer(
        ["cat", posix.resolve(WORKING_DIRECTORY, query.path)],
        { onStdout: (chunk) => chunks.push(chunk) }
      );

      if (exitCode !== 0) {
        return status(404);
      }

      return new Response(Buffer.concat(chunks));
    },
    { query: t.Object({ path: t.String() }) }
  )
  .put(
    "/files",
    async ({ query, body, status }) => {
      const stderr: Buffer[] = [];

      const exitCode = await execInContainer(
        [
          "sh",
          "-c",
          'mkdir -p "$(dirname "$1")" && cat > "$1"',
          "sh",
          posix.resolve(WORKING_DIRECTORY, query.path),
        ],
        { stdin: new Uint8Array(body), onStderr: (chunk) => stderr.push(chunk) }
      );

      if (exitCode !== 0) {
        throw new Error(Buffer.concat(stderr).toString());
      }

      return status(204);
    },
    {
      query: t.Object({ path: t.String() }),
      body: t.ArrayBuffer(),
      parse: "arrayBuffer",
    }
  )
  .listen(env.SANDBOX_PORT);

const killContainer = async () => {
  await container.kill();
  process.exit();
};

process.once("SIGINT", killContainer);
process.once("SIGTERM", killContainer);
