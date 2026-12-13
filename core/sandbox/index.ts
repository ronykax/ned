import { stat } from "node:fs/promises";
import { posix } from "node:path";
import type { Experimental_SandboxSession as SandboxSession } from "ai";
import { Sandbox } from "microsandbox";

const SANDBOX_NAME = "glacier";
const WORKING_DIRECTORY = "/workspace";

const notImplemented = () => Promise.reject(new Error("Not implemented"));

const resolvePath = (path: string) => posix.resolve(WORKING_DIRECTORY, path);

const hostWorkspace = process.env.SANDBOX_WORKSPACE;

if (!hostWorkspace) {
  throw new Error("SANDBOX_WORKSPACE is not set");
}

const workspaceStats = await stat(hostWorkspace).catch(() => null);

if (!workspaceStats?.isDirectory()) {
  throw new Error(`SANDBOX_WORKSPACE is not a folder: ${hostWorkspace}`);
}

const vm = await Sandbox.builder(SANDBOX_NAME)
  .image("alpine")
  .volume(WORKING_DIRECTORY, (mount) => mount.bind(hostWorkspace))
  .workdir(WORKING_DIRECTORY)
  .connectOrCreate();

export const sandboxSession: SandboxSession = {
  description: `Alpine Linux sandbox. The working directory is ${WORKING_DIRECTORY}.`,

  run: async ({ command, workingDirectory = ".", env = {} }) => {
    const output = await vm.execWith("sh", (options) =>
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

    if (!(await vm.fs().exists(fullPath))) {
      return null;
    }

    const text = await vm.fs().readToString(fullPath);
    return text
      .split("\n")
      .slice(startLine - 1, endLine)
      .join("\n");
  },

  readBinaryFile: async ({ path }) => {
    const fullPath = resolvePath(path);

    if (!(await vm.fs().exists(fullPath))) {
      return null;
    }

    return vm.fs().read(fullPath);
  },

  writeTextFile: async ({ path, content }) => {
    const fullPath = resolvePath(path);
    await vm.exec("mkdir", ["-p", posix.dirname(fullPath)]);
    await vm.fs().write(fullPath, content);
  },

  readFile: notImplemented,
  writeFile: notImplemented,
  writeBinaryFile: notImplemented,
  stat: notImplemented,
  listDirectory: notImplemented,
  deleteFile: notImplemented,
  spawn: notImplemented,
};
