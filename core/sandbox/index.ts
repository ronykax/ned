import { treaty } from "@elysiajs/eden";
import type { Experimental_SandboxSession } from "ai";
import { env } from "./env.ts";
import type { App } from "./server.ts";

const HEALTH_CHECK_TIMEOUT_MS = 2000;

const api = treaty<App>(env.SANDBOX_URL, {
  headers: { authorization: `Bearer ${env.SANDBOX_TOKEN}` },
});

const notImplemented = () => Promise.reject(new Error("Not implemented"));

export const isSandboxRunning = async () => {
  const { error } = await api.health.get({
    fetch: { signal: AbortSignal.timeout(HEALTH_CHECK_TIMEOUT_MS) },
  });

  return !error;
};

export const sandboxSession: Experimental_SandboxSession = {
  description:
    "A shell on the host machine. Relative paths resolve against the workspace folder.",

  run: async ({ command, workingDirectory, env: commandEnv, abortSignal }) => {
    const { data, error } = await api.run.post(
      { command, workingDirectory, env: commandEnv },
      { fetch: { signal: abortSignal } }
    );

    if (error) {
      throw error;
    }

    return data;
  },

  readBinaryFile: async ({ path, abortSignal }) => {
    const { data, error } = await api.files.get({
      query: { path },
      fetch: { signal: abortSignal },
    });

    if (error?.status === 404) {
      return null;
    }

    if (error) {
      throw error;
    }

    return new Uint8Array(data);
  },

  readTextFile: async ({ path, startLine = 1, endLine, abortSignal }) => {
    const bytes = await sandboxSession.readBinaryFile({ path, abortSignal });

    if (!bytes) {
      return null;
    }

    return new TextDecoder()
      .decode(bytes)
      .split("\n")
      .slice(startLine - 1, endLine)
      .join("\n");
  },

  writeTextFile: async ({ path, content, abortSignal }) => {
    const { error } = await api.files.put(content, {
      query: { path },
      fetch: { signal: abortSignal },
    });

    if (error) {
      throw error;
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
