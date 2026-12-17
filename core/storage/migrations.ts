import { basename } from "node:path";
import type { Storage } from "unstorage";
import { prefixStorage } from "unstorage";

interface Migration {
  name: string;
  up: (storage: Storage) => Promise<void>;
}

export const migrations: Migration[] = [
  {
    name: "move-chats-into-folders",
    up: async (storage) => {
      const moveItem = async (from: string, to: string) => {
        await storage.setItem(to, await storage.getItem(from));
        await storage.removeItem(from);
      };

      const lastChannel = await storage.getItem<{ name: string }>(
        "last-channel.json"
      );
      const chatFiles = (
        await prefixStorage(storage, "chats").getKeys()
      ).filter((file) => !file.includes(":"));
      const jobFiles = await prefixStorage(storage, "jobs").getKeys();

      if (jobFiles.length > 0 && !lastChannel) {
        throw new Error("Jobs exist, but no chat is known to move them to.");
      }

      await Promise.all(
        chatFiles.map((file) =>
          moveItem(
            `chats:${file}`,
            `chats:${basename(file, ".json")}:messages.json`
          )
        )
      );

      if (!lastChannel) {
        return;
      }

      await Promise.all(
        jobFiles.map((file) =>
          moveItem(
            `jobs:${file}`,
            `chats:${lastChannel.name}:${basename(file, ".json")}.job.json`
          )
        )
      );

      await moveItem(
        "last-channel.json",
        `chats:${lastChannel.name}:channel.json`
      );
    },
  },
  {
    name: "store-messages-as-json-lines",
    up: async (storage) => {
      const messageFiles = (await storage.getKeys("chats")).filter((key) =>
        key.endsWith(":messages.json")
      );

      await Promise.all(
        messageFiles.map(async (key) => {
          const messages = await storage.getItem<unknown[]>(key);
          const lines = (messages ?? [])
            .map((message) => `${JSON.stringify(message)}\n`)
            .join("");

          await storage.setItem(`${key}l`, lines);
          await storage.removeItem(key);
        })
      );
    },
  },
  {
    name: "indent-json-files",
    up: async (storage) => {
      const jsonFiles = (await storage.getKeys("chats")).filter((key) =>
        key.endsWith(".json")
      );

      await Promise.all(
        jsonFiles.map(async (key) =>
          storage.setItem(
            key,
            `${JSON.stringify(await storage.getItem(key), null, 2)}\n`
          )
        )
      );
    },
  },
];
