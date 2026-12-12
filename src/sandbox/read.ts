import { detectMediaType } from "@ai-sdk/provider-utils";
import { tool } from "ai";
import { isBinaryFileSync } from "isbinaryfile";
import { z } from "zod";

const MAX_LINES = 2000;
const MAX_BYTES = 50 * 1024;
const MAX_LINE_LENGTH = 2000;
const MAX_IMAGE_BYTES = 4.5 * 1024 * 1024;

const IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
]);

type ReadOutput =
  | { type: "text"; text: string }
  | { type: "image"; mediaType: string; data: string };

const clampLine = (line: string) =>
  line.length > MAX_LINE_LENGTH
    ? `${line.slice(0, MAX_LINE_LENGTH)}… [line truncated]`
    : line;

const readImage = (bytes: Uint8Array, mediaType: string): ReadOutput => {
  const data = Buffer.from(bytes).toString("base64");

  if (data.length > MAX_IMAGE_BYTES) {
    const megabytes = (data.length / 1024 / 1024).toFixed(1);
    return {
      type: "text",
      text: `Image is too large to view (${megabytes} MB). Make it smaller first, for example with ImageMagick in bash.`,
    };
  }

  return { type: "image", mediaType, data };
};

const readText = (text: string, offset: number, limit: number): ReadOutput => {
  const lines = text.split("\n");
  const start = offset - 1;

  if (text.endsWith("\n")) {
    lines.pop();
  }

  if (start >= lines.length) {
    throw new Error(
      `offset ${offset} is past the end of the file (${lines.length} lines).`
    );
  }

  const kept: string[] = [];
  let bytes = 0;

  for (const line of lines.slice(start, start + Math.min(limit, MAX_LINES))) {
    const clamped = clampLine(line);
    bytes += Buffer.byteLength(clamped) + 1;
    if (bytes > MAX_BYTES) {
      break;
    }
    kept.push(clamped);
  }

  const last = start + kept.length;
  const content = kept.join("\n");

  return {
    type: "text",
    text:
      last < lines.length
        ? `${content}\n\n[Showing lines ${offset}-${last} of ${lines.length}. Use offset=${last + 1} to continue.]`
        : content,
  };
};

export const read = tool({
  description:
    "Read a file. Text output stops at 2000 lines or 50 KB, and lines longer than 2000 characters are cut; " +
    "use offset and limit to read more. PNG, JPEG, GIF, and WebP files are shown to you as images.",
  inputSchema: z.object({
    path: z
      .string()
      .describe("File path, absolute or relative to the working directory."),
    offset: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Line number to start at, from 1."),
    limit: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Maximum number of lines to read."),
  }),
  execute: async (
    { path, offset = 1, limit = MAX_LINES },
    { experimental_sandbox: sandbox }
  ): Promise<ReadOutput> => {
    if (!sandbox) {
      throw new Error("No sandbox is available.");
    }

    const bytes = await sandbox.readBinaryFile({ path });

    if (bytes === null) {
      throw new Error(`File not found: ${path}`);
    }

    const mediaType = detectMediaType({ data: bytes, topLevelType: "image" });

    if (mediaType && IMAGE_TYPES.has(mediaType)) {
      return readImage(bytes, mediaType);
    }

    if (isBinaryFileSync(Buffer.from(bytes))) {
      return { type: "text", text: "Binary file, not shown." };
    }

    return readText(new TextDecoder().decode(bytes), offset, limit);
  },
  toModelOutput: ({ output }) =>
    output.type === "image"
      ? {
          type: "content",
          value: [
            { type: "text", text: `Image file [${output.mediaType}]` },
            {
              type: "file",
              mediaType: output.mediaType,
              data: { type: "data", data: output.data },
            },
          ],
        }
      : { type: "text", value: output.text },
});
