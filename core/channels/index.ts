import * as discord from "@ned/discord/respond";
import * as imessage from "@ned/imessage/respond";
import * as tui from "@ned/tui/respond";
import type { UserContent } from "ai";
import type { Channel } from "./schema.ts";

type ChannelOf<Name extends Channel["name"]> = Extract<Channel, { name: Name }>;

const channels: {
  [Name in Channel["name"]]: {
    respond: (
      channel: ChannelOf<Name>,
      content: Exclude<UserContent, string>
    ) => Promise<void>;
  };
} = { discord, imessage, tui };

export const respond = <Name extends Channel["name"]>(
  channel: ChannelOf<Name>,
  content: Exclude<UserContent, string>
) => channels[channel.name].respond(channel, content);
