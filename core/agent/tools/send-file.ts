import type { Context } from "@ai-sdk/provider-utils";
import { detectMediaType } from "@ai-sdk/provider-utils";
import type { ToolExecutionOptions } from "ai";
import { tool } from "ai";
import { z } from "zod";
import { requireSandbox } from "../utils.ts";

export const sendFile = tool({
  description:
    "Send a file from the sandbox to the user. It reaches them in the order you call this tool, " +
    "so put any caption for the file in the text right before the call.",
  inputSchema: z.object({
    path: z
      .string()
      .describe("File path, absolute or relative to the working directory."),
  }),
  execute: async (
    { path },
    { experimental_sandbox }: ToolExecutionOptions<Context>
  ) => {
    const sandbox = requireSandbox(experimental_sandbox);

    const uint8Array = await sandbox.readBinaryFile({ path });

    if (uint8Array === null) {
      throw new Error(`File not found: ${path}`);
    }

    const mediaType =
      detectMediaType({ data: uint8Array }) ?? "application/octet-stream";

    return { path, mediaType, uint8Array };
  },
  toModelOutput: ({ output }) => ({
    type: "text",
    value: `Sent ${output.path}.`,
  }),
});
