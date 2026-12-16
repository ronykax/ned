import { db } from "@ned/db";
import { jobs } from "@ned/db/schema";
import { tool } from "ai";
import { z } from "zod";

export const listJobs = tool({
  description: "List all scheduled jobs and the chat each one goes to.",
  inputSchema: z.object({}),
  execute: async () => {
    const rows = await db.select().from(jobs);
    return rows.map(({ channel, ...job }) => ({ ...job, chat: channel.name }));
  },
});
