import { tool } from "ai";
import { z } from "zod";
import { env } from "../env.ts";

export const getTime = tool({
  description: "Get the current date and time.",
  inputSchema: z.object({}),
  execute: () => {
    const timeZone = env.TIMEZONE;

    const now = new Intl.DateTimeFormat("en-US", {
      dateStyle: "full",
      timeStyle: "long",
      timeZone,
    }).format(new Date());

    return `${now} (${timeZone})`;
  },
});
