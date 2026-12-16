import { bindings, defineConfig, triggers } from "cf/config";

export default defineConfig({
  worker: {
    name: "ned-imessage",
    compatibilityDate: "2026-12-01",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "index.ts",
    triggers: [
      triggers.queue({
        maxBatchSize: 1,
        maxRetries: 0,
        name: "ned-imessage",
      }),
    ],
    env: {
      MESSAGES: bindings.queue({
        name: "ned-imessage",
      }),
    },
  },
});
