import { parse as parseVtt } from "@plussub/srt-vtt-parser";
import { decodeHtmlEntities, normalizeVttCueText } from "@/lib/documents/normalize-vtt-text";
import type { ParsedMeetingTranscript, TranscriptTurn } from "./types";

const SPEAKER_LINE_RE =
  /^([A-Za-zÀ-ú][A-Za-zÀ-ú\s.'-]{1,60}?)\s{2,}(\d{1,2}:\d{2})?\s*(.*)$/;

const SPEAKER_COLON_RE = /^([^:\n]{2,80}):\s*([\s\S]*)$/;

function parseTimestampToMs(ts: string): number | undefined {
  const m = ts.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return undefined;
  const h = m[3] !== undefined ? Number.parseInt(m[1], 10) : 0;
  const min = m[3] !== undefined ? Number.parseInt(m[2], 10) : Number.parseInt(m[1], 10);
  const sec = m[3] !== undefined ? Number.parseInt(m[3], 10) : Number.parseInt(m[2], 10);
  return (h * 3600 + min * 60 + sec) * 1000;
}

function mergeTurns(turns: TranscriptTurn[]): TranscriptTurn[] {
  const merged: TranscriptTurn[] = [];
  for (const turn of turns) {
    const last = merged[merged.length - 1];
    if (last && last.speaker === turn.speaker) {
      last.text = `${last.text}\n${turn.text}`.trim();
      if (turn.endMs !== undefined) last.endMs = turn.endMs;
    } else {
      merged.push({ ...turn });
    }
  }
  return merged;
}

/** Parse VTT bruto (Teams) em turnos com speaker. */
export function parseVttTranscript(raw: string): ParsedMeetingTranscript {
  const parsed = parseVtt(raw);
  const turns: TranscriptTurn[] = [];

  for (const entry of parsed.entries) {
    const text = normalizeVttCueText(entry.text);
    if (!text) continue;

    const speakerMatch = entry.text.match(/<v\s+([^>]+)>/i);
    const speaker = speakerMatch
      ? decodeHtmlEntities(speakerMatch[1].trim()) || "Desconhecido"
      : "Desconhecido";

    const startMs = entry.from;
    const endMs = entry.to;

    turns.push({ speaker, text, startMs, endMs });
  }

  const merged = mergeTurns(turns);
  const speakers = [...new Set(merged.map((t) => t.speaker))];

  return {
    turns: merged,
    speakers,
    rawCharCount: raw.length,
  };
}

/** Parse transcrição DOCX/texto com linhas `Speaker   0:07texto`. */
export function parseDocxStyleTranscript(raw: string): ParsedMeetingTranscript {
  const turns: TranscriptTurn[] = [];

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.length < 4) continue;

    const m = trimmed.match(SPEAKER_LINE_RE);
    if (m) {
      const speaker = m[1].trim();
      const timeMs = m[2] ? parseTimestampToMs(m[2]) : undefined;
      const text = (m[3] ?? "").trim();
      if (text) {
        turns.push({ speaker, text, startMs: timeMs });
      }
      continue;
    }

    const last = turns[turns.length - 1];
    if (last) {
      last.text = `${last.text}\n${trimmed}`.trim();
    }
  }

  const merged = mergeTurns(turns);
  const speakers = [...new Set(merged.map((t) => t.speaker))];

  return {
    turns: merged.length > 0 ? merged : [{ speaker: "Desconhecido", text: raw.trim() }],
    speakers: speakers.length > 0 ? speakers : ["Desconhecido"],
    rawCharCount: raw.length,
  };
}

/** Parse transcrição já extraída com linhas `Speaker: texto`. */
export function parseSpeakerColonTranscript(raw: string): ParsedMeetingTranscript {
  const turns: TranscriptTurn[] = [];

  for (const block of raw.split(/\n\n+/)) {
    const trimmed = block.trim();
    if (!trimmed) continue;
    const m = trimmed.match(SPEAKER_COLON_RE);
    if (m) {
      turns.push({ speaker: m[1].trim(), text: m[2].trim() });
      continue;
    }
    const last = turns[turns.length - 1];
    if (last) {
      last.text = `${last.text}\n${trimmed}`.trim();
    } else {
      turns.push({ speaker: "Desconhecido", text: trimmed });
    }
  }

  const speakers = [...new Set(turns.map((t) => t.speaker))];
  return {
    turns: turns.length > 0 ? turns : [{ speaker: "Desconhecido", text: raw.trim() }],
    speakers: speakers.length > 0 ? speakers : ["Desconhecido"],
    rawCharCount: raw.length,
  };
}

export function parseMeetingTranscript(
  raw: string,
  fileName?: string
): ParsedMeetingTranscript {
  const trimmed = raw.trim();
  if (trimmed.startsWith("WEBVTT")) {
    return parseVttTranscript(trimmed);
  }
  if (SPEAKER_COLON_RE.test(trimmed.split("\n\n")[0] ?? "")) {
    return parseSpeakerColonTranscript(trimmed);
  }
  if (fileName?.toLowerCase().endsWith(".vtt") && !trimmed.startsWith("WEBVTT")) {
    return parseSpeakerColonTranscript(trimmed);
  }
  if (SPEAKER_LINE_RE.test(trimmed.split("\n").find((l) => l.trim().length > 10) ?? "")) {
    return parseDocxStyleTranscript(trimmed);
  }
  return {
    turns: [{ speaker: "Desconhecido", text: trimmed }],
    speakers: ["Desconhecido"],
    rawCharCount: trimmed.length,
  };
}

/** Formato legível para prompts LLM. */
export function formatTranscriptForPrompt(transcript: ParsedMeetingTranscript): string {
  return transcript.turns
    .map((t) => {
      const time =
        t.startMs !== undefined
          ? `[${formatMs(t.startMs)}] `
          : "";
      return `${time}${t.speaker}: ${t.text}`;
    })
    .join("\n\n");
}

function formatMs(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, "0")}`;
}
