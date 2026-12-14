import { db } from "@ned/db";
import { jobs } from "@ned/db/schema";
import { tool } from "ai";
import { z } from "zod";

const channelSchema = z.discriminatedUnion("name", [
  z.object({
    name: z.literal("discord"),
    channelId: z.string().describe("The Discord channel ID to post in."),
  }),
]);

export const createJob = tool({
  description:
    "Schedule a job. When it runs, you get the prompt and your answer goes to the channel. " +
    "Give everyMs to repeat the job; leave it out to run it once.",
  inputSchema: z.object({
    prompt: z
      .string()
      .describe(
        "What to do when the job runs, written as an instruction to yourself."
      ),
    channel: channelSchema.describe("Where to send the answer."),
    runAt: z.iso
      .datetime({ offset: true })
      .describe(
        "When to run first, as an ISO 8601 date and time with an offset."
      ),
    everyMs: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("How often to repeat, in milliseconds."),
  }),
  execute: async ({ prompt, channel, runAt, everyMs }) => {
    const [job] = await db
      .insert(jobs)
      .values({ prompt, channel, runAt: new Date(runAt), everyMs })
      .returning();

    return job;
  },
});
