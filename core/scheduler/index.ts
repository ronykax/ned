import type { ChannelSender } from "@ned/agent";
import { runAgent } from "@ned/agent";
import type { ChannelTarget } from "@ned/channels";
import { db } from "@ned/db";
import { jobs } from "@ned/db/schema";
import * as discord from "@ned/discord/channel";
import * as imessage from "@ned/imessage/channel";
import { eq, lte } from "drizzle-orm";

const pollMs = 30_000;

const createChannelSender = (target: ChannelTarget): ChannelSender => {
  switch (target.name) {
    case "discord":
      return discord.createSender(target);
    case "imessage":
      return imessage.createSender(target);
    default:
      throw new Error("Unknown channel.");
  }
};

const runJob = async (job: typeof jobs.$inferSelect) => {
  if (job.everyMs) {
    const runAt = new Date(job.runAt.getTime() + job.everyMs);
    await db.update(jobs).set({ runAt }).where(eq(jobs.id, job.id));
  } else {
    await db.delete(jobs).where(eq(jobs.id, job.id));
  }

  const { instructions, transform, send } = createChannelSender(job.channel);
  const result = await runAgent({
    chatId: job.channel.name,
    content: [{ type: "text", text: `<job>\n${job.prompt}\n</job>` }],
    channel: job.channel,
    channelInstructions: instructions,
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
