import { tool } from "ai";
import { z } from "zod";

export const getTime = tool({
  description: "Get the current date and time.",
  inputSchema: z.object({}),
  execute: () => {
    const timeZone = process.env.TIMEZONE;

    const now = new Intl.DateTimeFormat("en-US", {
      dateStyle: "full",
      timeStyle: "long",
      timeZone,
    }).format(new Date());

    return `${now} (${timeZone})`;
  },
});
