import type { ChannelSender } from "@ned/agent";
import { runAgent } from "@ned/agent";
import type { ChannelTarget } from "@ned/channels";
import * as discord from "@ned/discord/channel";
import * as imessage from "@ned/imessage/channel";
import type { Job } from "@ned/storage/jobs";
import { listJobs, removeJob, saveJob } from "@ned/storage/jobs";
import { loadLastChannel } from "@ned/storage/last-channel";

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

const runJob = async (key: string, job: Job) => {
  const channel = await loadLastChannel();

  if (!channel) {
    throw new Error(`No channel to send job ${key} to yet.`);
  }

  if (job.everyMs) {
    const runAt = new Date(job.runAt.getTime() + job.everyMs);
    await saveJob(key, { ...job, runAt });
  } else {
    await removeJob(key);
  }

  const { instructions, transform, send } = createChannelSender(channel);
  const result = await runAgent({
    chatId: channel.name,
    content: [{ type: "text", text: `<job>\n${job.prompt}\n</job>` }],
    channelInstructions: instructions,
    transform,
  });

  if (result) {
    await send(result);
  }
};

setInterval(async () => {
  const now = new Date();
  const dueJobs = (await listJobs()).filter(({ job }) => job.runAt <= now);

  for (const { key, job } of dueJobs) {
    runJob(key, job).catch(console.error);
  }
}, pollMs);
