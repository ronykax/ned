import { z } from "zod";

export const channelSchema = z.object({
  name: z.literal("imessage"),
  senderId: z.string(),
  spaceId: z.string(),
});
