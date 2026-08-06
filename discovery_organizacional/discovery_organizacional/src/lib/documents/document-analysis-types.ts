export interface DocumentPrefillAnswer {
  questionNumber: number;
  answer: string;
  score: number | null;
  confidence: string;
  source?: string;
}

export interface DocumentAnalysisResult {
  process_name?: string;
  process_summary?: string;
  pre_filled_answers?: DocumentPrefillAnswer[];
  steps?: Array<{ order: number; description: string; system?: string }>;
  observations?: string;
}
