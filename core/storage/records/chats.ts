import type { ModelMessage } from "ai";
import { modelMessageSchema } from "ai";
import { z } from "zod";
import { storage } from "../index.ts";

const chatKey = (chatId: string) => `chats:${chatId}.json`;

export const loadChat = async (chatId: string) =>
  z
    .array(modelMessageSchema)
    .parse((await storage.getItem(chatKey(chatId))) ?? []);

export const saveChat = (chatId: string, messages: ModelMessage[]) =>
  storage.setItem(chatKey(chatId), messages);

export const appendToChat = async (chatId: string, messages: ModelMessage[]) =>
  saveChat(chatId, [...(await loadChat(chatId)), ...messages]);
