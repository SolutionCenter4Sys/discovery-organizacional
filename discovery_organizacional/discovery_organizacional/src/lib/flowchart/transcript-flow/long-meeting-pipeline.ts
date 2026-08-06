import {
  extractProcessModelFromTranscript,
  mergeProcessModelParts,
} from "./process-model-extractor";
import {
  formatTranscriptForPrompt,
  parseMeetingTranscript,
} from "./parse-meeting-transcript";
import {
  getTranscriptCharLimit,
  getTranscriptChunkSize,
} from "./transcript-flow-env";
import type { ParsedMeetingTranscript, ProcessModel } from "./types";

export interface LongMeetingExtractResult {
  model: ProcessModel;
  chunkCount: number;
  usedMapReduce: boolean;
  inputTokens: number;
  outputTokens: number;
  llmModel: string;
}

function splitTranscriptTurns(
  transcript: ParsedMeetingTranscript,
  chunkSize: number
): ParsedMeetingTranscript[] {
  const chunks: ParsedMeetingTranscript[] = [];
  let current: ParsedMeetingTranscript = {
    turns: [],
    speakers: transcript.speakers,
    rawCharCount: 0,
  };
  let currentChars = 0;

  for (const turn of transcript.turns) {
    const turnChars = turn.text.length + turn.speaker.length + 4;
    if (currentChars + turnChars > chunkSize && current.turns.length > 0) {
      chunks.push(current);
      current = { turns: [], speakers: transcript.speakers, rawCharCount: 0 };
      currentChars = 0;
    }
    current.turns.push(turn);
    currentChars += turnChars;
  }

  if (current.turns.length > 0) {
    chunks.push(current);
  }

  return chunks;
}

/**
 * Extrai ProcessModel de transcrições longas via map-reduce SEQUENCIAL
 * (preserva ordem causal — chunks não são resumidos em paralelo).
 */
export async function extractProcessModelLongMeeting(
  rawText: string,
  fileName?: string,
  options?: { model?: string; mergeModel?: string }
): Promise<LongMeetingExtractResult> {
  const transcript = parseMeetingTranscript(rawText, fileName);
  const formatted = formatTranscriptForPrompt(transcript);
  const charLimit = getTranscriptCharLimit();
  const chunkSize = getTranscriptChunkSize();

  if (formatted.length <= charLimit) {
    const single = await extractProcessModelFromTranscript(transcript, {
      fileName,
      model: options?.model,
    });
    return {
      model: single.model,
      chunkCount: 1,
      usedMapReduce: false,
      inputTokens: single.inputTokens,
      outputTokens: single.outputTokens,
      llmModel: single.llmModel,
    };
  }

  const chunks = splitTranscriptTurns(transcript, chunkSize);
  const parts: ProcessModel[] = [];
  let totalIn = 0;
  let totalOut = 0;
  let lastModel = options?.model ?? "";

  for (let i = 0; i < chunks.length; i++) {
    const part = await extractProcessModelFromTranscript(chunks[i], {
      fileName: `${fileName ?? "transcript"} — parte ${i + 1}/${chunks.length}`,
      model: options?.model,
    });
    parts.push(part.model);
    totalIn += part.inputTokens;
    totalOut += part.outputTokens;
    lastModel = part.llmModel;
  }

  const merged = await mergeProcessModelParts(parts, {
    model: options?.mergeModel,
  });

  return {
    model: merged.model,
    chunkCount: chunks.length,
    usedMapReduce: true,
    inputTokens: totalIn + merged.inputTokens,
    outputTokens: totalOut + merged.outputTokens,
    llmModel: merged.llmModel || lastModel,
  };
}
