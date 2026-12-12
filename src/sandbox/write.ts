import { tool } from "ai";
import { z } from "zod";

export const write = tool({
  description:
    "Create a file, or replace all of its content. Missing parent directories are created. " +
    "To change part of an existing file, use edit.",
  inputSchema: z.object({
    path: z
      .string()
      .describe("File path, absolute or relative to the working directory."),
    content: z.string().describe("The full content of the file."),
  }),
  execute: async ({ path, content }, { experimental_sandbox: sandbox }) => {
    if (!sandbox) {
      throw new Error("No sandbox is available.");
    }

    await sandbox.writeTextFile({ path, content });

    return `Wrote ${path}.`;
  },
});
