import { tool } from "ai";
import { isBinaryFileSync } from "isbinaryfile";
import { z } from "zod";

const MAX_LINES = 2000;
const MAX_BYTES = 50 * 1024;
const MAX_LINE_LENGTH = 2000;

const clampLine = (line: string) =>
  line.length > MAX_LINE_LENGTH
    ? `${line.slice(0, MAX_LINE_LENGTH)}… [line truncated]`
    : line;

const tail = (output: string) => {
  const lines = output.split("\n");
  const kept: string[] = [];
  let bytes = 0;

  for (const line of lines.map(clampLine).toReversed()) {
    bytes += Buffer.byteLength(line) + 1;
    if (kept.length === MAX_LINES || bytes > MAX_BYTES) {
      break;
    }
    kept.push(line);
  }

  const text = kept.toReversed().join("\n");

  return kept.length < lines.length
    ? `[Showing the last ${kept.length} of ${lines.length} lines. Narrow the output with grep, head, or tail.]\n${text}`
    : text;
};

export const bash = tool({
  description:
    "Run a shell command (sh, Alpine Linux) in the sandbox. Commands start in the working directory. " +
    "The result shows stdout, then stderr, then the exit code if it is not 0. " +
    "Output longer than 2000 lines or 50 KB is cut to its last part. " +
    "Use read, write, and edit for files instead of cat, echo, or sed.",
  inputSchema: z.object({
    command: z.string().describe("The shell command to run."),
  }),
  execute: async ({ command }, { experimental_sandbox: sandbox }) => {
    if (!sandbox) {
      throw new Error("No sandbox is available.");
    }

    const { exitCode, stdout, stderr } = await sandbox.run({ command });
    const output = [stdout, stderr].filter(Boolean).join("\n").trimEnd();

    const result = isBinaryFileSync(Buffer.from(output))
      ? "[Binary output not shown. Use the read tool to view images.]"
      : tail(output) || "(no output)";

    return exitCode === 0 ? result : `${result}\n\nExit code: ${exitCode}`;
  },
});
