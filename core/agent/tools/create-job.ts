import { channelSchema } from "@ned/channels/schema";
import { db } from "@ned/db";
import { jobs } from "@ned/db/schema";
import { tool } from "ai";
import { z } from "zod";

export const createJob = tool({
  description:
    "Schedule a job. When it runs, you get the prompt and your answer goes to this chat. " +
    "Give everyMs to repeat the job; leave it out to run it once.",
  inputSchema: z.object({
    prompt: z
      .string()
      .describe(
        "What to do when the job runs, written as an instruction to yourself."
      ),
    runAt: z.iso
      .datetime({ offset: true })
      .describe(
        "When to run first, as an ISO 8601 date and time with an offset."
      )
      .transform((value) => new Date(value)),
    everyMs: z
      .int()
      .positive()
      .optional()
      .describe("How often to repeat, in milliseconds."),
  }),
  contextSchema: z.object({ channel: channelSchema.optional() }),
  execute: async ({ prompt, runAt, everyMs }, { context: { channel } }) => {
    if (!channel) {
      throw new Error("This chat cannot receive jobs.");
    }

    const [job] = await db
      .insert(jobs)
      .values({ channel, prompt, runAt, everyMs })
      .returning({ id: jobs.id });

    return job;
  },
});
