import type { Experimental_SandboxSession } from "ai";
import { env } from "./env.ts";
import type { RunEvent } from "./server.ts";

const WORKING_DIRECTORY = "/workspace";
const HEALTH_CHECK_TIMEOUT_MS = 2000;

const authorization = `Bearer ${env.SANDBOX_TOKEN}`;

const notImplemented = () => Promise.reject(new Error("Not implemented"));

const fileUrl = (path: string) => {
  const url = new URL("/files", env.SANDBOX_URL);

  url.searchParams.set("path", path);

  return url;
};

const readBinaryFile = async ({
  path,
  abortSignal,
}: {
  path: string;
  abortSignal?: AbortSignal;
}) => {
  const response = await fetch(fileUrl(path), {
    headers: { authorization },
    signal: abortSignal,
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(await response.text());
  }

  return response.bytes();
};

export const isSandboxRunning = () =>
  fetch(new URL("/health", env.SANDBOX_URL), {
    headers: { authorization },
    signal: AbortSignal.timeout(HEALTH_CHECK_TIMEOUT_MS),
  }).then(
    (response) => response.ok,
    () => false
  );

export const sandboxSession: Experimental_SandboxSession = {
  description: `Debian Linux sandbox. The working directory is ${WORKING_DIRECTORY}.`,

  run: async ({ command, workingDirectory, env: commandEnv, abortSignal }) => {
    const response = await fetch(new URL("/run", env.SANDBOX_URL), {
      method: "POST",
      headers: { authorization, "content-type": "application/json" },
      body: JSON.stringify({ command, workingDirectory, env: commandEnv }),
      signal: abortSignal,
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    const lines = (await response.text()).split("\n").filter(Boolean);
    let stdout = "";
    let stderr = "";
    let exitCode: number | undefined;

    for (const line of lines) {
      const event: RunEvent = JSON.parse(line);

      if ("stdout" in event) {
        stdout += event.stdout;
      } else if ("stderr" in event) {
        stderr += event.stderr;
      } else {
        ({ exitCode } = event);
      }
    }

    if (exitCode === undefined) {
      throw new Error("The sandbox closed the stream before the command ended");
    }

    return { exitCode, stdout, stderr };
  },

  readTextFile: async ({ path, startLine = 1, endLine, abortSignal }) => {
    const bytes = await readBinaryFile({ path, abortSignal });

    if (!bytes) {
      return null;
    }

    return new TextDecoder()
      .decode(bytes)
      .split("\n")
      .slice(startLine - 1, endLine)
      .join("\n");
  },

  readBinaryFile,

  writeTextFile: async ({ path, content, abortSignal }) => {
    const response = await fetch(fileUrl(path), {
      method: "PUT",
      headers: { authorization },
      body: content,
      signal: abortSignal,
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }
  },

  readFile: notImplemented,
  writeFile: notImplemented,
  writeBinaryFile: notImplemented,
  stat: notImplemented,
  listDirectory: notImplemented,
  deleteFile: notImplemented,
  spawn: notImplemented,
};
