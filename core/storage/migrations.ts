import { basename } from "node:path";
import type { RunnableMigration } from "umzug";
import type { Storage } from "unstorage";
import { prefixStorage } from "unstorage";

export const migrations: RunnableMigration<Storage>[] = [
  {
    name: "move-chats-into-folders",
    up: async ({ context: storage }) => {
      const moveItem = async (from: string, to: string) => {
        await storage.setItem(to, await storage.getItem(from));
        await storage.removeItem(from);
      };

      const lastChannel = await storage.getItem<{ name: string }>(
        "last-channel.json"
      );
      const chatFiles = await prefixStorage(storage, "chats").getKeys();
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
];
