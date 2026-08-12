import { env } from "@/config/env";

export const uploadConfig = {
  get maxSize() {
    return env().MAX_UPLOAD_SIZE;
  },
  get storagePath() {
    return env().UPLOAD_PATH;
  },
  allowedMimeTypes: [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword",
    "text/plain",
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
  ] as const,
  allowedExtensions: ["pdf", "docx", "doc", "txt", "png", "jpg", "jpeg", "webp"] as const,
  /** Below this character count an extracted PDF is treated as scanned -> OCR path. */
  ocrTextThreshold: 220,
} as const;

export type AllowedMimeType = (typeof uploadConfig.allowedMimeTypes)[number];
