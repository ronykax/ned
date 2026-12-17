import { z } from "zod";

export const channelSchema = z.object({
  name: z.literal("discord"),
  channelId: z.string(),
});
