import { runAgent } from "@ned/agent";
import type { UserContent } from "ai";
import type { z } from "zod";
import type { channelSchema } from "./schema.ts";

export const respond = async (
  channel: z.infer<typeof channelSchema>,
  content: Exclude<UserContent, string>
) => {
  const result = await runAgent({ channel, content });
  await result?.consumeStream();
};
