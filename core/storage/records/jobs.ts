import { z } from "zod";
import { storage, writeJson } from "../index.ts";

const jobKey = /^chats:(?<chatId>[^:]+):[^:]+\.job\.json$/u;

export const jobSchema = z.strictObject({
  prompt: z.string(),
  everyMs: z.int().positive().optional(),
  runAt: z.coerce.date(),
});

export type Job = z.infer<typeof jobSchema>;

export const listJobs = async () => {
  const jobFiles = (await storage.getKeys("chats")).flatMap((key) => {
    const chatId = jobKey.exec(key)?.groups?.chatId;
    return chatId ? [{ key, chatId }] : [];
  });

  const files = await Promise.all(
    jobFiles.map(async ({ key, chatId }) => ({
      key,
      chatId,
      result: jobSchema.safeParse(await storage.getItem(key)),
    }))
  );

  return files.flatMap(({ key, chatId, result }) => {
    if (!result.success) {
      console.error(`Skipping invalid job ${key}:`, result.error.issues);
      return [];
    }

    return [{ key, chatId, job: result.data }];
  });
};

export const saveJob = (key: string, job: Job) => writeJson(key, job);

export const removeJob = (key: string) => storage.removeItem(key);
