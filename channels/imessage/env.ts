import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  server: {
    PHOTON_API_KEY: z.string(),
    PHOTON_PROJECT_ID: z.string(),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});
