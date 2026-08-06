/** Detecta se o texto extraído é transcrição de reunião (VTT Teams, DOCX transcript). */

const VTT_MARKERS = /^WEBVTT/m;
const TEAMS_SPEAKER_TAG = /<v\s+[^>]+>/i;
const DOCX_SPEAKER_LINE = /^[A-Za-zÀ-ú].{2,50}\s{2,}\d{1,2}:\d{2}/m;
const TRANSCRIPT_KEYWORDS =
  /\b(transcri(?:ção|cao)|transcription|começou a transcri|started transcription)\b/i;

export function isMeetingTranscriptText(
  text: string,
  fileName?: string
): boolean {
  if (!text?.trim()) return false;

  const lowerName = fileName?.toLowerCase() ?? "";
  if (lowerName.endsWith(".vtt")) return true;

  const sample = text.slice(0, 8000);
  if (VTT_MARKERS.test(sample)) return true;
  if (TEAMS_SPEAKER_TAG.test(sample)) return true;
  if (/^[^:\n]{2,60}:\s+\S/m.test(sample.split("\n\n")[0] ?? "")) return true;

  const lines = sample.split("\n").slice(0, 40);
  const speakerLines = lines.filter((l) => DOCX_SPEAKER_LINE.test(l.trim())).length;
  if (speakerLines >= 2) return true;

  if (TRANSCRIPT_KEYWORDS.test(sample.slice(0, 500))) return true;

  return false;
}

export function isTranscriptFlowEngineEnabled(): boolean {
  const flag = process.env.TRANSCRIPT_FLOW_ENGINE?.trim().toLowerCase();
  return flag === "1" || flag === "true" || flag === "yes";
}
