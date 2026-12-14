import * as discord from "@ned/discord/channel";
import * as telegram from "@ned/telegram/channel";
import { z } from "zod";
import type { AgentResult, AgentTransform } from "./index";

export const channelTarget = z.discriminatedUnion("name", [
  discord.target,
  telegram.target,
]);

export type ChannelTarget = z.infer<typeof channelTarget>;

export const channelSender = z.discriminatedUnion("name", [
  discord.sender,
  telegram.sender,
]);

export interface ChannelSender {
  send: (result: AgentResult) => Promise<void>;
  transform?: AgentTransform;
}
