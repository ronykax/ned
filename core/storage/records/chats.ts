import type { ChannelTarget } from "@ned/channels";
import { channelTarget } from "@ned/channels";
import type { ModelMessage } from "ai";
import { modelMessageSchema } from "ai";
import { z } from "zod";
import { storage } from "../index.ts";

const messagesKey = (chatId: string) => `chats:${chatId}:messages.json`;
const channelKey = (chatId: string) => `chats:${chatId}:channel.json`;

export const loadChat = async (chatId: string) =>
  z
    .array(modelMessageSchema)
    .parse((await storage.getItem(messagesKey(chatId))) ?? []);

export const saveChat = (chatId: string, messages: ModelMessage[]) =>
  storage.setItem(messagesKey(chatId), messages);

export const appendToChat = async (chatId: string, messages: ModelMessage[]) =>
  saveChat(chatId, [...(await loadChat(chatId)), ...messages]);

export const loadChatChannel = async (chatId: string) =>
  channelTarget.nullable().parse(await storage.getItem(channelKey(chatId)));

export const saveChatChannel = (chatId: string, channel: ChannelTarget) =>
  storage.setItem(channelKey(chatId), channel);
