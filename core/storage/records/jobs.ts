import { z } from "zod";
import { storage } from "../index.ts";

export const jobSchema = z.strictObject({
  prompt: z.string(),
  everyMs: z.int().positive().optional(),
  runAt: z.coerce.date(),
});

export type Job = z.infer<typeof jobSchema>;

export const listJobs = async () => {
  const keys = await storage.getKeys("jobs");
  const files = await Promise.all(
    keys.map(async (key) => ({
      key,
      result: jobSchema.safeParse(await storage.getItem(key)),
    }))
  );

  return files.flatMap(({ key, result }) => {
    if (!result.success) {
      console.error(`Skipping invalid job ${key}:`, result.error.issues);
      return [];
    }

    return [{ key, job: result.data }];
  });
};

export const saveJob = (key: string, job: Job) => storage.setItem(key, job);

export const removeJob = (key: string) => storage.removeItem(key);
