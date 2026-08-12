import { z } from "zod";

export const chatMessageSchema = z.object({
  message: z.string().min(1, "Message cannot be empty").max(4000),
  chatId: z.string().uuid().optional(),
});

export const renameChatSchema = z.object({ title: z.string().min(1).max(120) });
