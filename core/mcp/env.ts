import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  server: {
    MCP_PUBLIC_URL: z.url(),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});

export const callbackUrl = new URL("/callback", env.MCP_PUBLIC_URL).href;
export const eventsUrl = new URL("/events", env.MCP_PUBLIC_URL).href;
