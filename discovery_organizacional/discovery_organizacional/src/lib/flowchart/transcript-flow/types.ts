/** Tipos BPMN-canônicos para IR intermediária (transcrição → fluxograma). */

export type ProcessElementKind =
  | "start_event"
  | "end_event"
  | "activity"
  | "gateway_exclusive"
  | "system_task"
  | "subprocess"
  | "wait_event";

export interface ProcessModelElement {
  id: string;
  kind: ProcessElementKind;
  /** Label BPMN (infinitivo para activity, pergunta? para gateway). */
  label: string;
  actor?: string;
  system?: string;
  /** Trecho da transcrição que sustenta o elemento. */
  sourceQuote?: string;
  speaker?: string;
}

export interface ProcessModelEdge {
  from: string;
  to: string;
  label?: string;
  /** Fluxo de exceção / alternativo. */
  exceptional?: boolean;
}

export interface ProcessModelMeta {
  processName?: string;
  /** Speakers identificados como experts/analistas do processo. */
  processExperts: string[];
  /** Todos os speakers na reunião. */
  speakers: string[];
  sourceFile?: string;
  durationHint?: string;
}

export interface ProcessModel {
  meta: ProcessModelMeta;
  elements: ProcessModelElement[];
  edges: ProcessModelEdge[];
}

export interface TranscriptTurn {
  speaker: string;
  text: string;
  startMs?: number;
  endMs?: number;
}

export interface ParsedMeetingTranscript {
  turns: TranscriptTurn[];
  speakers: string[];
  rawCharCount: number;
}
