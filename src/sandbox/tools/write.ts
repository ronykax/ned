import { tool } from "ai";
import { z } from "zod";
import { requireSandbox } from "../utils.ts";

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
  execute: async ({ path, content }, { experimental_sandbox }) => {
    const sandbox = requireSandbox(experimental_sandbox);

    await sandbox.writeTextFile({ path, content });

    return `Wrote ${path}.`;
  },
});
