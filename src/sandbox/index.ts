import { mkdir } from "node:fs/promises";
import { posix } from "node:path";
import type { Experimental_SandboxSession as SandboxSession } from "ai";
import { Sandbox } from "microsandbox";

const WORKING_DIRECTORY = "/workspace";
const HOST_WORKSPACE = process.env.SANDBOX_WORKSPACE;

if (!HOST_WORKSPACE) {
  throw new Error("SANDBOX_WORKSPACE is not set");
}

await mkdir(HOST_WORKSPACE, { recursive: true });

const glacier = await Sandbox.builder("glacier")
  .image("alpine")
  .volume(WORKING_DIRECTORY, (mount) => mount.bind(HOST_WORKSPACE))
  .workdir(WORKING_DIRECTORY)
  .connectOrCreate();

const resolvePath = (path: string) => posix.resolve(WORKING_DIRECTORY, path);

const notImplemented = () => Promise.reject(new Error("Not implemented"));

export const sandbox: SandboxSession = {
  description: `Alpine Linux sandbox. The working directory is ${WORKING_DIRECTORY}.`,

  run: async ({ command, workingDirectory = ".", env = {} }) => {
    const output = await glacier.execWith("sh", (options) =>
      options.args(["-c", command]).cwd(resolvePath(workingDirectory)).envs(env)
    );

    return {
      exitCode: output.code,
      stdout: output.stdout(),
      stderr: output.stderr(),
    };
  },

  readTextFile: async ({ path, startLine = 1, endLine }) => {
    const fullPath = resolvePath(path);

    if (!(await glacier.fs().exists(fullPath))) {
      return null;
    }

    const text = await glacier.fs().readToString(fullPath);
    return text
      .split("\n")
      .slice(startLine - 1, endLine)
      .join("\n");
  },

  readBinaryFile: async ({ path }) => {
    const fullPath = resolvePath(path);

    if (!(await glacier.fs().exists(fullPath))) {
      return null;
    }

    return glacier.fs().read(fullPath);
  },

  writeTextFile: async ({ path, content }) => {
    const fullPath = resolvePath(path);
    await glacier.exec("mkdir", ["-p", posix.dirname(fullPath)]);
    await glacier.fs().write(fullPath, content);
  },

  readFile: notImplemented,
  writeFile: notImplemented,
  writeBinaryFile: notImplemented,
  stat: notImplemented,
  listDirectory: notImplemented,
  deleteFile: notImplemented,
  spawn: notImplemented,
};
