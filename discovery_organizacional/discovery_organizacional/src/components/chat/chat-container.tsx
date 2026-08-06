"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { QUESTIONS, getQuestionsByNumbers } from "@/lib/questions";
import { REQUIRED_STEPS, OPTIONAL_STEP } from "@/lib/chat-steps";
import { WizardProgress } from "./wizard-progress";
import { StepSlidersCard } from "./step-sliders-card";
import { StepTextCard } from "./step-text-card";
import { StepVolumeCard } from "./step-volume-card";
import { StepROICard } from "./step-roi-card";
import { StepOptionalIntroCard } from "./step-optional-intro-card";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  Upload,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import {
  getResponses,
  getProcess,
  upsertResponse,
  upsertScore,
  updateProcess,
} from "@/lib/supabase-queries";
import {
  calculateCategoryScore,
  calculateAutomationPotential,
  determineAutomationCoverage,
  calculateFTE,
  calculateROI,
  ROIInputs,
} from "@/lib/scoring-engine";
import { ScoreCategory } from "@/types";

type AnswerMap = Record<number, { answer: string; score: number | null }>;
type WizardPhase = "steps" | "optional-intro" | "optional-steps";

const DEFAULT_ROI_CONFIG: ROIInputs = {
  hourlyRateArea: 45,
  hourlyRateDev: 120,
  hoursToBuiltRobot: 160,
  workingHoursPerMonth: 176,
};

interface ChatContainerProps {
  processId: string;
  mode?: "deep" | "quick" | "rediscovery";
}

export function ChatContainer({ processId }: ChatContainerProps) {
  const router = useRouter();
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [roiConfig, setRoiConfig] = useState<ROIInputs>(DEFAULT_ROI_CONFIG);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [phase, setPhase] = useState<WizardPhase>("steps");
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [completionOverlay, setCompletionOverlay] = useState(false);
  const [completionCountdown, setCompletionCountdown] = useState(5);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const initialized = useRef(false);
  const contentRef = useRef<HTMLDivElement>(null);

  // Load existing responses and ROI config on mount; resume at first incomplete step
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    // Load ROI config: process record → localStorage → defaults
    getProcess(processId)
      .then((proc) => {
        if (!proc) return;
        let base = DEFAULT_ROI_CONFIG;
        try {
          const stored = localStorage.getItem("roi_config");
          if (stored) {
            const parsed = JSON.parse(stored);
            base = {
              hourlyRateArea: Number(parsed.hourlyRateArea) || base.hourlyRateArea,
              hourlyRateDev: Number(parsed.hourlyRateDev) || base.hourlyRateDev,
              hoursToBuiltRobot: Number(parsed.hoursToBuiltRobot) || base.hoursToBuiltRobot,
              workingHoursPerMonth: Number(parsed.workingHoursPerMonth) || base.workingHoursPerMonth,
            };
          }
        } catch { /* ignore */ }
        setRoiConfig({
          hourlyRateArea: proc.roi_hourly_rate_area ?? base.hourlyRateArea,
          hourlyRateDev: proc.roi_hourly_rate_dev ?? base.hourlyRateDev,
          hoursToBuiltRobot: proc.roi_hours_to_build ?? base.hoursToBuiltRobot,
          workingHoursPerMonth: proc.roi_working_hours_month ?? base.workingHoursPerMonth,
        });
      })
      .catch(() => {});

    getResponses(processId)
      .then((responses) => {
        if (responses.length === 0) return;
        const preAnswers: AnswerMap = {};
        for (const r of responses) {
          if (r.answer && r.answer.trim()) {
            preAnswers[r.question_number] = {
              answer: r.answer,
              score: r.score ?? null,
            };
          }
        }
        setAnswers(preAnswers);

        const firstIncomplete = REQUIRED_STEPS.findIndex((step) =>
          step.questionNumbers.some((n) => !preAnswers[n]?.answer?.trim())
        );
        setCurrentStepIdx(
          firstIncomplete >= 0 ? firstIncomplete : REQUIRED_STEPS.length - 1
        );
      })
      .catch(() => {});
  }, [processId]);

  // Scroll to top when step changes
  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [currentStepIdx, phase]);

  async function persistAnswer(
    qNum: number,
    answer: string,
    score: number | null,
    observations: string | null = null
  ) {
    const question = QUESTIONS.find((q) => q.number === qNum);
    if (!question) return;
    try {
      await upsertResponse({
        process_id: processId,
        question_number: qNum,
        category: question.category || null,
        question_key: question.key,
        answer,
        score,
        observations,
        ai_suggested_score: null,
      });
    } catch {
      // non-blocking
    }
  }

  function handleSliderAnswer(
    questionNumber: number,
    score: number,
    label: string
  ) {
    setAnswers((prev) => ({
      ...prev,
      [questionNumber]: { answer: label, score },
    }));
    persistAnswer(questionNumber, label, score);
  }

  function handleTextAnswer(questionNumber: number, text: string) {
    setAnswers((prev) => ({
      ...prev,
      [questionNumber]: { answer: text, score: null },
    }));
    // Saved on step completion via flushTextAnswers
  }

  function handleVolumeAnswer(questionNumber: number, value: string) {
    setAnswers((prev) => ({
      ...prev,
      [questionNumber]: { answer: value, score: null },
    }));
    persistAnswer(questionNumber, value, null);
  }

  async function flushTextAnswers(stepIdx: number) {
    const step = REQUIRED_STEPS[stepIdx];
    if (!step || step.uiType !== "text") return;
    for (const n of step.questionNumbers) {
      const ans = answers[n];
      if (ans?.answer?.trim()) {
        await persistAnswer(n, ans.answer, null);
      }
    }
  }

  function isStepComplete(stepIdx: number): boolean {
    const step = REQUIRED_STEPS[stepIdx];
    if (!step) return false;
    return step.questionNumbers.every((n) => {
      const ans = answers[n];
      return ans && ans.answer.trim() !== "";
    });
  }

  async function handleNext() {
    await flushTextAnswers(currentStepIdx);

    // Persist ROI config when leaving the "roi" step
    const currentStep = REQUIRED_STEPS[currentStepIdx];
    if (currentStep?.uiType === "roi") {
      try {
        await updateProcess(processId, {
          roi_hourly_rate_area: roiConfig.hourlyRateArea,
          roi_hourly_rate_dev: roiConfig.hourlyRateDev,
          roi_hours_to_build: roiConfig.hoursToBuiltRobot,
          roi_working_hours_month: roiConfig.workingHoursPerMonth,
        });
      } catch {
        // non-blocking
      }
    }

    if (currentStepIdx < REQUIRED_STEPS.length - 1) {
      setCurrentStepIdx((prev) => prev + 1);
    } else {
      setPhase("optional-intro");
    }
  }

  function handleBack() {
    if (phase === "optional-steps") {
      setPhase("optional-intro");
      return;
    }
    if (phase === "optional-intro") {
      setPhase("steps");
      setCurrentStepIdx(REQUIRED_STEPS.length - 1);
      return;
    }
    if (currentStepIdx > 0) {
      setCurrentStepIdx((prev) => prev - 1);
    }
  }

  function handleAcceptOptional() {
    setPhase("optional-steps");
  }

  async function handleSkipOptional() {
    await finalize();
  }

  async function handleCompleteOptional() {
    for (const n of OPTIONAL_STEP.questionNumbers) {
      const ans = answers[n];
      if (ans?.answer?.trim()) {
        await persistAnswer(n, ans.answer, ans.score);
      }
    }
    await finalize();
  }

  async function finalize() {
    setIsSaving(true);
    try {
      await computeAndSaveScores();
      setCompletionOverlay(true);
    } finally {
      setIsSaving(false);
    }
  }

  async function computeAndSaveScores() {
    const questionScores: Record<number, number> = {};
    for (const [num, val] of Object.entries(answers)) {
      if (val.score != null) questionScores[Number(num)] = val.score;
    }

    const categories: ScoreCategory[] = [
      "stability",
      "data_complexity",
      "info_quality",
      "bottleneck",
      "technology",
      "frequency",
    ];

    const categoryScores = {} as Record<ScoreCategory, number>;
    for (const cat of categories) {
      categoryScores[cat] = calculateCategoryScore(cat, questionScores);
    }

    const automationPotential = calculateAutomationPotential(categoryScores);
    const automationCoverage = determineAutomationCoverage(categoryScores);
    const fte = calculateFTE({
      numCollaborators: Number(answers[18]?.answer) || 1,
      periodicity: answers[30]?.answer || "Semanal",
      frequencyCount: Number(answers[31]?.answer) || 1,
      executionTimeMinutes: Number(answers[33]?.answer) || 0,
    });

    // roiConfig state is already resolved (process → localStorage → defaults) and
    // was persisted to the process record when the user advanced past the ROI step
    const roiResult = calculateROI(fte.fteAnnual, roiConfig);

    try {
      await upsertScore({
        process_id: processId,
        stability_score: categoryScores.stability,
        data_complexity_score: categoryScores.data_complexity,
        info_quality_score: categoryScores.info_quality,
        bottleneck_score: categoryScores.bottleneck,
        technology_score: categoryScores.technology,
        frequency_score: categoryScores.frequency,
        automation_potential: automationPotential,
        automation_coverage: automationCoverage,
        fte_weekly: fte.fteWeekly,
        fte_annual: fte.fteAnnual,
        roi_annual: roiResult.roiAnnual,
      });

      await updateProcess(processId, { status: "completed" });
    } catch {
      // non-blocking
    }
  }

  // Completion countdown
  useEffect(() => {
    if (!completionOverlay) return;
    if (completionCountdown <= 0) {
      router.push(`/processes/${processId}`);
      return;
    }
    const timer = setTimeout(
      () => setCompletionCountdown((c) => c - 1),
      1000
    );
    return () => clearTimeout(timer);
  }, [completionOverlay, completionCountdown, router, processId]);

  // File upload for pre-fill (official questions only, Q1-Q34)
  async function handleFileUpload(file: File) {
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("process_id", processId);
      const res = await fetch("/api/document-analysis", {
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        const { analysis } = await res.json();
        if (analysis?.pre_filled_answers?.length) {
          const newAnswers = { ...answers };
          for (const ans of analysis.pre_filled_answers) {
            if (ans.questionNumber <= 34 && ans.answer?.trim()) {
              newAnswers[ans.questionNumber] = {
                answer: ans.answer,
                score: ans.score ?? null,
              };
              persistAnswer(
                ans.questionNumber,
                ans.answer,
                ans.score ?? null,
                `[Via documento: ${file.name}]`
              );
            }
          }
          setAnswers(newAnswers);
        }
      }
    } catch {
      // non-blocking
    } finally {
      setIsUploading(false);
    }
  }

  // Step content
  const currentStep = phase === "steps" ? REQUIRED_STEPS[currentStepIdx] : null;
  const stepQuestions = currentStep
    ? getQuestionsByNumbers(currentStep.questionNumbers)
    : [];
  const optionalQuestions = getQuestionsByNumbers(OPTIONAL_STEP.questionNumbers);

  // FTE preview for the ROI step (derived from volumetry answers)
  const fteForROIPreview = (() => {
    const n18 = Number(answers[18]?.answer);
    const n31 = Number(answers[31]?.answer);
    const n33 = Number(answers[33]?.answer);
    if (!n18 || !n31 || !n33) return null;
    return calculateFTE({
      numCollaborators: n18,
      periodicity: answers[30]?.answer || "Semanal",
      frequencyCount: n31,
      executionTimeMinutes: n33,
    }).fteAnnual;
  })();

  const canGoBack =
    phase !== "steps" || currentStepIdx > 0;

  const canGoNext = isStepComplete(currentStepIdx);

  const isLastRequired = currentStepIdx === REQUIRED_STEPS.length - 1;

  return (
    <div className="flex flex-col h-full relative">
      {/* Completion overlay */}
      {completionOverlay && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-foursys-bg/80 backdrop-blur-sm">
          <div className="rounded-2xl border border-white/10 bg-foursys-surface shadow-2xl p-8 text-center space-y-4 max-w-sm mx-4">
            <CheckCircle2 className="h-12 w-12 mx-auto text-foursys-success" />
            <div>
              <p className="text-lg font-semibold text-foursys-text">
                Entrevista concluída!
              </p>
              <p className="text-sm text-foursys-text-muted mt-1">
                Os scores foram calculados e salvos.
              </p>
            </div>
            <Button
              variant="accent"
              className="w-full"
              onClick={() => router.push(`/processes/${processId}`)}
            >
              Ver Resultados
            </Button>
            <p className="text-xs text-foursys-text-dim">
              Redirecionando em {completionCountdown}s…
            </p>
          </div>
        </div>
      )}

      {/* Progress */}
      <WizardProgress
        currentStepIdx={currentStepIdx}
        phase={phase}
        stepTitle={currentStep?.title ?? ""}
        stepSubtitle={currentStep?.subtitle ?? ""}
      />

      {/* Main scrollable content */}
      <div ref={contentRef} className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto px-4 py-8">
          {phase === "steps" && currentStep && (
            <>
              {currentStep.uiType === "sliders" && (
                <StepSlidersCard
                  questions={stepQuestions}
                  answers={answers}
                  onAnswer={handleSliderAnswer}
                />
              )}
              {currentStep.uiType === "text" && (
                <StepTextCard
                  questions={stepQuestions}
                  answers={answers}
                  onAnswer={handleTextAnswer}
                />
              )}
              {currentStep.uiType === "volume" && (
                <StepVolumeCard
                  questions={stepQuestions}
                  answers={answers}
                  onAnswer={handleVolumeAnswer}
                />
              )}
              {currentStep.uiType === "roi" && (
                <StepROICard
                  config={roiConfig}
                  onChange={setRoiConfig}
                  fteAnnual={fteForROIPreview}
                />
              )}
            </>
          )}

          {phase === "optional-intro" && (
            <StepOptionalIntroCard
              onAccept={handleAcceptOptional}
              onSkip={handleSkipOptional}
            />
          )}

          {phase === "optional-steps" && (
            <StepSlidersCard
              questions={optionalQuestions}
              answers={answers}
              onAnswer={handleSliderAnswer}
            />
          )}
        </div>
      </div>

      {/* Navigation footer */}
      {phase !== "optional-intro" && (
        <div className="shrink-0 border-t border-white/5 bg-foursys-bg/90 backdrop-blur-sm px-4 py-3">
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
            {/* Upload doc */}
            <div>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".pdf,.doc,.docx,.txt"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file);
                  e.target.value = "";
                }}
              />
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-foursys-text-dim hover:text-foursys-text-muted"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-3 w-3 mr-1.5 animate-spin" />
                    Analisando…
                  </>
                ) : (
                  <>
                    <Upload className="h-3 w-3 mr-1.5" />
                    Pré-preencher com doc
                  </>
                )}
              </Button>
            </div>

            {/* Back / Next */}
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleBack}
                disabled={!canGoBack}
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Anterior
              </Button>

              {phase === "optional-steps" ? (
                <Button
                  variant="accent"
                  size="sm"
                  onClick={handleCompleteOptional}
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Concluir"
                  )}
                </Button>
              ) : (
                <Button
                  variant="accent"
                  size="sm"
                  onClick={handleNext}
                  disabled={!canGoNext || isSaving}
                >
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isLastRequired ? (
                    "Finalizar"
                  ) : (
                    <>
                      Próxima
                      <ChevronRight className="h-4 w-4 ml-1" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
