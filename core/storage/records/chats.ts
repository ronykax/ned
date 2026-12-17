import type { ChannelTarget } from "@ned/channels";
import { channelTarget } from "@ned/channels";
import type { ModelMessage } from "ai";
import { modelMessageSchema } from "ai";
import { z } from "zod";
import { readJsonLines, storage, writeJson, writeJsonLines } from "../index.ts";

const messagesKey = (chatId: string) => `chats:${chatId}:messages.jsonl`;
const channelKey = (chatId: string) => `chats:${chatId}:channel.json`;

export const loadChat = async (chatId: string) =>
  z.array(modelMessageSchema).parse(await readJsonLines(messagesKey(chatId)));

export const saveChat = (chatId: string, messages: ModelMessage[]) =>
  writeJsonLines(messagesKey(chatId), messages);

export const appendToChat = async (chatId: string, messages: ModelMessage[]) =>
  saveChat(chatId, [...(await loadChat(chatId)), ...messages]);

export const loadChatChannel = async (chatId: string) =>
  channelTarget.nullable().parse(await storage.getItem(channelKey(chatId)));

export const saveChatChannel = (chatId: string, channel: ChannelTarget) =>
  writeJson(channelKey(chatId), channel);
