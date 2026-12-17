import type { ChannelTarget } from "@ned/channels";
import { channelTarget } from "@ned/channels";
import { storage } from "../index.ts";

const LAST_CHANNEL_KEY = "last-channel.json";

export const loadLastChannel = async () =>
  channelTarget.nullable().parse(await storage.getItem(LAST_CHANNEL_KEY));

export const saveLastChannel = (channel: ChannelTarget) =>
  storage.setItem(LAST_CHANNEL_KEY, channel);
