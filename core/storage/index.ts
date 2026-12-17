import { createStorage } from "unstorage";
import httpDriver from "unstorage/drivers/http";
import { env } from "./env.ts";

export const storage = createStorage({
  driver: httpDriver({
    base: new URL("/storage", env.SANDBOX_URL).href,
    headers: { authorization: `Bearer ${env.SANDBOX_TOKEN}` },
  }),
});
