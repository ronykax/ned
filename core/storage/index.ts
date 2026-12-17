import { createStorage } from "unstorage";
import httpDriver from "unstorage/drivers/http";
import { env } from "./env.ts";

export const storage = createStorage({
  driver: httpDriver({
    base: new URL("/storage", env.SANDBOX_URL).href,
    headers: { authorization: `Bearer ${env.SANDBOX_TOKEN}` },
  }),
});

// unstorage minifies objects passed to setItem, but stores strings as they are.
export const writeJson = (key: string, value: unknown) =>
  storage.setItem(key, `${JSON.stringify(value, null, 2)}\n`);

const toLine = (value: unknown) => `${JSON.stringify(value)}\n`;

export const writeJsonLines = (key: string, values: unknown[]) =>
  storage.setItem(key, values.map(toLine).join(""));

// getItem would parse a file with a single line as one JSON value, so read the raw bytes.
export const readJsonLines = async (key: string): Promise<unknown[]> => {
  const file = await storage.getItemRaw<ArrayBuffer>(key);

  if (!file) {
    return [];
  }

  return new TextDecoder()
    .decode(file)
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => JSON.parse(line));
};
