import * as discord from "@ned/discord/schema";
import * as imessage from "@ned/imessage/schema";
import * as tui from "@ned/tui/schema";
import { z } from "zod";

export const channelSchema = z.discriminatedUnion("name", [
  discord.channelSchema,
  imessage.channelSchema,
  tui.channelSchema,
]);

export type Channel = z.infer<typeof channelSchema>;
