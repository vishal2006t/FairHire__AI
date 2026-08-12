import { getCollection } from "@/db/connection";
import { newId, normalizeId, normalizeIds } from "@/db/repositories/base.repository";
import { COLLECTIONS, type Chat, type ChatMessage } from "@/db/schema";
import type { MessageRole } from "@/constants";

const chatsColl = getCollection<Chat>(COLLECTIONS.chats);
const messagesColl = getCollection<ChatMessage>(COLLECTIONS.chatMessages);

export const chatRepository = {
  async createChat(userId: string, title: string, modelUsed?: string): Promise<Chat> {
    const id = newId();
    const now = new Date();
    const doc: Chat = {
      _id: id,
      id,
      userId,
      title,
      modelUsed: modelUsed ?? null,
      createdAt: now,
      updatedAt: now,
    };
    await chatsColl.insertOne(doc);
    return doc;
  },

  async findChat(id: string): Promise<Chat | null> {
    const doc = await chatsColl.findOne({ _id: id });
    return normalizeId(doc);
  },

  async listChats(userId: string, limit = 40): Promise<Chat[]> {
    const docs = await chatsColl.find({ userId }).sort({ updatedAt: -1 }).limit(limit).toArray();
    return normalizeIds(docs);
  },

  async renameChat(id: string, title: string): Promise<void> {
    await chatsColl.updateOne({ _id: id }, { $set: { title, updatedAt: new Date() } });
  },

  async touchChat(id: string, modelUsed?: string): Promise<void> {
    await chatsColl.updateOne(
      { _id: id },
      { $set: { updatedAt: new Date(), ...(modelUsed ? { modelUsed } : {}) } },
    );
  },

  async removeChat(id: string): Promise<void> {
    await chatsColl.deleteOne({ _id: id });
  },

  async addMessage(chatId: string, role: MessageRole, content: string): Promise<ChatMessage> {
    const id = newId();
    const doc: ChatMessage = {
      _id: id,
      id,
      chatId,
      role,
      content,
      createdAt: new Date(),
    };
    await messagesColl.insertOne(doc);
    return doc;
  },

  async listMessages(chatId: string, limit = 100): Promise<ChatMessage[]> {
    const docs = await messagesColl.find({ chatId }).sort({ createdAt: 1 }).limit(limit).toArray();
    return normalizeIds(docs);
  },
};
