import { strFromU8, unzipSync } from "fflate";
import { aiConfig } from "@/config/ai.config";
import { uploadConfig } from "@/config/upload.config";
import { AppError, ValidationError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { openRouterService } from "@/services/ai/openrouter.service";
import { cleanExtractedText } from "@/services/resume/anonymizer.service";

export interface ExtractionResult {
  text: string;
  usedOcr: boolean;
  pages: number;
}

/** PDF text layer extraction (pdf.js under the hood, serverless friendly). */
async function extractPdf(buffer: ArrayBuffer): Promise<{ text: string; pages: number }> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const document = await getDocumentProxy(new Uint8Array(buffer));
  const { text, totalPages } = await extractText(document, { mergePages: true });
  return { text: Array.isArray(text) ? text.join("\n") : text, pages: totalPages };
}

/** DOCX = zip archive; the document body lives in word/document.xml. */
function extractDocx(buffer: ArrayBuffer): string {
  const archive = unzipSync(new Uint8Array(buffer));
  const documentXml = archive["word/document.xml"];
  if (!documentXml) throw new ValidationError("This DOCX file does not contain a readable document body.");
  const xml = strFromU8(documentXml);
  return xml
    .replace(/<w:p[^>]*>/g, "\n")
    .replace(/<w:tab[^>]*\/>/g, " ")
    .replace(/<w:br[^>]*\/>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/**
 * OCR for scanned resumes / image uploads.
 * Uses the configured multimodal model - the provider is pluggable, so a local
 * Tesseract worker can be dropped in without touching call sites.
 */
async function runOcr(buffer: ArrayBuffer, mimeType: string): Promise<string> {
  if (!openRouterService.enabled) {
    throw new AppError(
      "This file has no readable text layer. Configure an AI provider for OCR, or paste your resume text instead.",
      422,
      "OCR_UNAVAILABLE",
    );
  }
  const base64 = Buffer.from(buffer).toString("base64");
  const result = await openRouterService.complete(
    [
      {
        role: "system",
        content:
          "You are an OCR engine. Transcribe the document image into clean plain text. Preserve section headings and bullet points. Output only the transcription.",
      },
      {
        role: "user",
        content: [
          { type: "text", text: "Transcribe this resume document." },
          { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } },
        ],
      },
    ],
    { model: aiConfig.visionModel, temperature: 0 },
  );
  return result.content;
}

export const textExtractionService = {
  /** Routes a file to the right extractor and falls back to OCR when needed. */
  async extract(buffer: ArrayBuffer, mimeType: string, fileName: string): Promise<ExtractionResult> {
    const extension = fileName.split(".").pop()?.toLowerCase() ?? "";

    if (mimeType === "application/pdf" || extension === "pdf") {
      let extracted = { text: "", pages: 0 };
      try {
        extracted = await extractPdf(buffer);
      } catch (error) {
        logger.warn("resume.pdf_extract_failed", { message: error instanceof Error ? error.message : "unknown" });
      }
      const cleaned = cleanExtractedText(extracted.text);
      if (cleaned.length >= uploadConfig.ocrTextThreshold) {
        return { text: cleaned, usedOcr: false, pages: extracted.pages };
      }
      // Scanned PDF -> OCR path
      const ocrText = cleanExtractedText(await runOcr(buffer, "application/pdf"));
      if (!ocrText) throw new ValidationError("We could not read any text from this PDF. Try a text-based export.");
      return { text: ocrText, usedOcr: true, pages: extracted.pages || 1 };
    }

    if (extension === "docx" || mimeType.includes("wordprocessingml")) {
      const cleaned = cleanExtractedText(extractDocx(buffer));
      if (cleaned.length < 60) throw new ValidationError("This document appears to be empty.");
      return { text: cleaned, usedOcr: false, pages: 1 };
    }

    if (mimeType.startsWith("text/") || extension === "txt") {
      const cleaned = cleanExtractedText(new TextDecoder().decode(buffer));
      if (cleaned.length < 60) throw new ValidationError("This document appears to be empty.");
      return { text: cleaned, usedOcr: false, pages: 1 };
    }

    if (mimeType.startsWith("image/")) {
      const cleaned = cleanExtractedText(await runOcr(buffer, mimeType));
      if (!cleaned) throw new ValidationError("We could not read any text from this image.");
      return { text: cleaned, usedOcr: true, pages: 1 };
    }

    throw new ValidationError(`Unsupported file type: ${mimeType || extension || "unknown"}`);
  },
};
