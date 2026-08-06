"use client";

import { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Circle,
  Square,
  Loader2,
  Monitor,
  Upload,
  CheckCircle2,
} from "lucide-react";

interface ScreenRecorderProps {
  processId: string;
  onAnalysisComplete: (analysis: ScreenAnalysisResult) => void;
}

export interface ScreenAnalysisResult {
  steps: Array<{
    order: number;
    description: string;
    system: string;
    duration_seconds: number;
    type: "navigation" | "data_entry" | "validation" | "wait" | "other";
  }>;
  systems_detected: string[];
  total_duration_seconds: number;
  process_summary: string;
  flowchart: {
    nodes: Array<{
      id: string;
      type: string;
      data: { label: string };
      position: { x: number; y: number };
    }>;
    edges: Array<{
      id: string;
      source: string;
      target: string;
      animated?: boolean;
    }>;
  };
  automation_observations: string;
}

export function ScreenRecorder({
  processId,
  onAnalysisComplete,
}: ScreenRecorderProps) {
  const [status, setStatus] = useState<
    "idle" | "recording" | "processing" | "done" | "error"
  >("idle");
  const [recordingTime, setRecordingTime] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval>>(null);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 2 },
        audio: false,
      });

      chunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: "video/webm",
      });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        processRecording();
      };

      stream.getVideoTracks()[0].onended = () => {
        if (mediaRecorder.state === "recording") {
          mediaRecorder.stop();
        }
      };

      mediaRecorder.start(1000);
      setStatus("recording");
      setRecordingTime(0);
      timerRef.current = setInterval(
        () => setRecordingTime((t) => t + 1),
        1000
      );
    } catch {
      setErrorMsg(
        "Não foi possível iniciar a gravação. Verifique as permissões do navegador."
      );
      setStatus("error");
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  }, []);

  async function processRecording() {
    setStatus("processing");

    try {
      const blob = new Blob(chunksRef.current, { type: "video/webm" });

      const formData = new FormData();
      formData.append("video", blob, "recording.webm");
      formData.append("process_id", processId);

      const res = await fetch("/api/video-analysis", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        throw new Error("Erro ao analisar gravação");
      }

      const { analysis } = await res.json();
      onAnalysisComplete(analysis);
      setStatus("done");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao processar gravação"
      );
      setStatus("error");
    }
  }

  async function handleVideoUpload(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;

    setStatus("processing");

    try {
      const formData = new FormData();
      formData.append("video", file);
      formData.append("process_id", processId);

      const res = await fetch("/api/video-analysis", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Erro ao analisar vídeo");

      const { analysis } = await res.json();
      onAnalysisComplete(analysis);
      setStatus("done");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao processar vídeo"
      );
      setStatus("error");
    }
  }

  function formatTime(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Monitor className="h-5 w-5" />
          Gravação de Tela
        </CardTitle>
        <CardDescription>
          Grave a execução do processo e a IA mapeará os passos automaticamente
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {status === "idle" && (
          <div className="flex flex-col items-center gap-4 py-6">
            <p className="text-sm text-muted-foreground text-center max-w-sm">
              Execute o processo normalmente enquanto a tela é gravada. A IA
              analisará o vídeo e extrairá os passos, sistemas e tempos.
            </p>
            <div className="flex gap-3">
              <Button onClick={startRecording}>
                <Circle className="h-4 w-4 mr-1 text-foursys-danger" />
                Iniciar Gravação
              </Button>
              <label className="cursor-pointer">
                <span className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium border border-input bg-background shadow-xs hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2">
                  <Upload className="h-4 w-4" />
                  Upload de Vídeo
                </span>
                <input
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={handleVideoUpload}
                />
              </label>
            </div>
          </div>
        )}

        {status === "recording" && (
          <div className="flex flex-col items-center gap-4 py-6">
            <div className="flex items-center gap-2 text-foursys-danger">
              <Circle className="h-3 w-3 fill-red-600 animate-pulse" />
              <span className="font-medium">Gravando</span>
            </div>
            <div className="text-3xl font-mono tabular-nums">
              {formatTime(recordingTime)}
            </div>
            <p className="text-xs text-muted-foreground">
              Execute o processo normalmente. Clique em parar quando terminar.
            </p>
            <Button variant="destructive" onClick={stopRecording}>
              <Square className="h-4 w-4 mr-1" />
              Parar Gravação
            </Button>
          </div>
        )}

        {status === "processing" && (
          <div className="flex flex-col items-center gap-4 py-6">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <div className="text-center">
              <p className="font-medium">Analisando gravação com IA...</p>
              <p className="text-xs text-muted-foreground mt-1">
                Identificando sistemas, etapas e tempos
              </p>
            </div>
          </div>
        )}

        {status === "done" && (
          <div className="flex flex-col items-center gap-4 py-6">
            <CheckCircle2 className="h-8 w-8 text-foursys-success" />
            <p className="font-medium">Análise concluída</p>
            <Button variant="outline" onClick={() => setStatus("idle")}>
              Gravar Novamente
            </Button>
          </div>
        )}

        {status === "error" && (
          <div className="text-center py-6 space-y-3">
            <p className="text-sm text-destructive">{errorMsg}</p>
            <Button variant="outline" onClick={() => setStatus("idle")}>
              Tentar Novamente
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
