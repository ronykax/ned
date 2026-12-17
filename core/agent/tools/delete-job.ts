import { db } from "@ned/db";
import { jobs } from "@ned/db/schema";
import { tool } from "ai";
import { eq } from "drizzle-orm";
import { z } from "zod";

export const deleteJob = tool({
  description: "Delete a scheduled job.",
  inputSchema: z.object({
    id: z.string().describe("The ID of the job, from list_jobs."),
  }),
  execute: async ({ id }) => {
    const deleted = await db.delete(jobs).where(eq(jobs.id, id)).returning();

    if (deleted.length === 0) {
      throw new Error(`No job with ID ${id}.`);
    }

    return `Deleted job ${id}.`;
  },
});
