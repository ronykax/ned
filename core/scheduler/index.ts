import { runAgent } from "@ned/agent";
import { channelSender } from "@ned/agent/channels";
import { db } from "@ned/db";
import { jobs } from "@ned/db/schema";
import { eq, lte } from "drizzle-orm";

const pollMs = 30_000;

const runJob = async (job: typeof jobs.$inferSelect) => {
  if (job.everyMs) {
    const runAt = new Date(job.runAt.getTime() + job.everyMs);
    await db.update(jobs).set({ runAt }).where(eq(jobs.id, job.id));
  } else {
    await db.delete(jobs).where(eq(jobs.id, job.id));
  }

  const { transform, send } = channelSender.parse(job.channel);
  const result = await runAgent({
    chatId: job.channel.name,
    content: `<job>\n${job.prompt}\n</job>`,
    transform,
  });

  if (result) {
    await send(result);
  }
};

setInterval(async () => {
  const dueJobs = await db
    .select()
    .from(jobs)
    .where(lte(jobs.runAt, new Date()));

  for (const job of dueJobs) {
    runJob(job).catch(console.error);
  }
}, pollMs);
