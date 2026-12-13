import { tool } from "ai";
import { z } from "zod";
import { requireSandbox } from "../utils.ts";

export const edit = tool({
  description:
    "Replace one piece of text in a file. oldText must match the file exactly, " +
    "including whitespace and indentation, and must occur only once. Read the file before you edit it.",
  inputSchema: z.object({
    path: z
      .string()
      .describe("File path, absolute or relative to the working directory."),
    oldText: z
      .string()
      .min(1)
      .describe(
        "The exact text to replace. Include enough surrounding lines to make it unique."
      ),
    newText: z.string().describe("The text to put in its place."),
  }),
  execute: async ({ path, oldText, newText }, { experimental_sandbox }) => {
    const sandbox = requireSandbox(experimental_sandbox);

    const text = await sandbox.readTextFile({ path });

    if (text === null) {
      throw new Error(`File not found: ${path}`);
    }

    const count = text.split(oldText).length - 1;

    if (count === 0) {
      throw new Error(
        `oldText was not found in ${path}. Read the file and copy the text exactly.`
      );
    }

    if (count > 1) {
      throw new Error(
        `oldText occurs ${count} times in ${path}. Add surrounding lines to make it unique.`
      );
    }

    await sandbox.writeTextFile({
      path,
      content: text.replace(oldText, () => newText),
    });

    return `Edited ${path}.`;
  },
});
