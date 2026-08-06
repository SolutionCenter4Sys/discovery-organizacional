import { parse as parseVtt } from "@plussub/srt-vtt-parser";
import mammoth from "mammoth";
import { extractPdfText, type PdfExtractResult } from "@/lib/pdf-extract";
import {
  decodeHtmlEntities,
  normalizeVttCueText,
} from "@/lib/documents/normalize-vtt-text";
import { formatTranscriptForPrompt } from "@/lib/flowchart/transcript-flow/parse-meeting-transcript";

export type SupportedMime =
  | "application/pdf"
  | "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  | "text/plain"
  | "text/vtt";

const SUPPORTED_MIMES = new Set<string>([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/vtt",
]);

export function isSupportedMime(mime: string): mime is SupportedMime {
  return SUPPORTED_MIMES.has(mime);
}

export interface ExtractTextInput {
  buffer: Buffer;
  mimeType: SupportedMime;
  fileName: string;
}

export type ExtractTextResult = PdfExtractResult;

function extractVttWithSpeakers(raw: string): string {
  const parsed = parseVtt(raw);
  const turns: Array<{ speaker: string; text: string }> = [];

  for (const entry of parsed.entries) {
    const text = normalizeVttCueText(entry.text);
    if (!text) continue;
    const speakerMatch = entry.text.match(/<v\s+([^>]+)>/i);
    const speaker = speakerMatch
      ? decodeHtmlEntities(speakerMatch[1].trim())
      : "Desconhecido";
    turns.push({ speaker, text });
  }

  if (turns.length === 0) return "";

  const merged: typeof turns = [];
  for (const turn of turns) {
    const last = merged[merged.length - 1];
    if (last && last.speaker === turn.speaker) {
      last.text = `${last.text}\n${turn.text}`;
    } else {
      merged.push({ ...turn });
    }
  }

  return formatTranscriptForPrompt({
    turns: merged,
    speakers: [...new Set(merged.map((t) => t.speaker))],
    rawCharCount: raw.length,
  });
}

export async function extractTextFromBuffer(
  input: ExtractTextInput
): Promise<ExtractTextResult> {
  const { buffer, mimeType } = input;

  switch (mimeType) {
    case "application/pdf":
      return extractPdfText(buffer);

    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
      try {
        const result = await mammoth.extractRawText({ buffer });
        const text = (result.value ?? "").trim();
        return { text, ok: text.length > 0 };
      } catch (err) {
        return {
          text: "",
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }

    case "text/vtt": {
      try {
        const raw = buffer.toString("utf8");
        const text = extractVttWithSpeakers(raw).trim();
        return { text, ok: text.length > 0 };
      } catch (err) {
        return {
          text: "",
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }

    case "text/plain": {
      const text = buffer.toString("utf8").trim();
      return { text, ok: text.length > 0 };
    }

    default: {
      const _exhaustive: never = mimeType;
      return {
        text: "",
        ok: false,
        error: `MIME não suportado: ${String(_exhaustive)}`,
      };
    }
  }
}
