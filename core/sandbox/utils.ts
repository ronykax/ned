import type { Experimental_SandboxSession as SandboxSession } from "ai";

const MAX_LINES = 2000;
const MAX_BYTES = 50 * 1024;
const MAX_LINE_LENGTH = 2000;

export const truncateLine = (line: string) =>
  line.length > MAX_LINE_LENGTH
    ? `${line.slice(0, MAX_LINE_LENGTH)}… [line truncated]`
    : line;

export const takeLines = (lines: string[], maxLines = MAX_LINES) => {
  const kept: string[] = [];
  let bytes = 0;

  for (const line of lines.slice(0, Math.min(maxLines, MAX_LINES))) {
    const truncated = truncateLine(line);
    bytes += Buffer.byteLength(truncated) + 1;
    if (bytes > MAX_BYTES) {
      break;
    }
    kept.push(truncated);
  }

  return kept;
};

export const requireSandbox = (sandbox: SandboxSession | undefined) => {
  if (!sandbox) {
    throw new Error("No sandbox is available.");
  }

  return sandbox;
};
