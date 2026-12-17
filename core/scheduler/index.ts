import type { ChannelSender } from "@ned/agent";
import { runAgent } from "@ned/agent";
import type { ChannelTarget } from "@ned/channels";
import * as discord from "@ned/discord/channel";
import * as imessage from "@ned/imessage/channel";
import { loadChatChannel } from "@ned/storage/chats";
import type { Job } from "@ned/storage/jobs";
import { listJobs, removeJob, saveJob } from "@ned/storage/jobs";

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

const runJob = async ({
  key,
  chatId,
  job,
}: {
  key: string;
  chatId: string;
  job: Job;
}) => {
  if (job.everyMs) {
    const runAt = new Date(job.runAt.getTime() + job.everyMs);
    await saveJob(key, { ...job, runAt });
  } else {
    await removeJob(key);
  }

  const channel = await loadChatChannel(chatId);
  const sender = channel && createChannelSender(channel);
  const result = await runAgent({
    chatId,
    content: [{ type: "text", text: `<job>\n${job.prompt}\n</job>` }],
    channelInstructions: sender?.instructions,
    transform: sender?.transform,
  });

  if (!result) {
    return;
  }

  await (sender ? sender.send(result) : result.consumeStream());
};

setInterval(async () => {
  const now = new Date();
  const dueJobs = (await listJobs()).filter(({ job }) => job.runAt <= now);

  for (const dueJob of dueJobs) {
    runJob(dueJob).catch(console.error);
  }
}, pollMs);
