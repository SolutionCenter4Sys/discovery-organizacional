"use client";

import { useState, useEffect, useCallback } from "react";
import {
  ReactFlow,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  BackgroundVariant,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Loader2,
  Bot,
  User,
  Zap,
  Clock,
  Wrench,
  Lightbulb,
  Layers,
} from "lucide-react";
import { getChatMessages } from "@/lib/supabase-queries";

interface ToBEAnalysis {
  automatable_steps: Array<{
    step_order: number;
    original_description: string;
    automation_description: string;
    tool: string;
    complexity: "low" | "medium" | "high";
    saving_hours_monthly: number;
    justification: string;
  }>;
  requires_human: Array<{
    step_order: number;
    description: string;
    reason: string;
  }>;
  recommended_stack: string;
  estimated_dev_hours: number;
  automation_percentage: number;
  quick_wins?: string[];
  implementation_phases?: Array<{
    phase: number;
    description: string;
    estimated_weeks: number;
  }>;
}

interface FlowchartData {
  nodes: Node[];
  edges: Edge[];
}

interface ProcessToBeProps {
  processId: string;
}

export function ProcessToBe({ processId }: ProcessToBeProps) {
  const [toBeAnalysis, setToBeAnalysis] = useState<ToBEAnalysis | null>(null);
  const [flowchartAsIs, setFlowchartAsIs] = useState<FlowchartData | null>(
    null
  );
  const [flowchartToBe, setFlowchartToBe] = useState<FlowchartData | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [nodesAsIs, setNodesAsIs, onNodesChangeAsIs] = useNodesState<Node>([]);
  const [edgesAsIs, setEdgesAsIs, onEdgesChangeAsIs] = useEdgesState<Edge>([]);
  const [nodesToBe, setNodesToBe, onNodesChangeToBe] = useNodesState<Node>([]);
  const [edgesToBe, setEdgesToBe, onEdgesChangeToBe] = useEdgesState<Edge>([]);

  const loadData = useCallback(async () => {
    try {
      const messages = await getChatMessages(processId);
      const importMsg = messages.find(
        (m: { metadata?: Record<string, unknown> }) =>
          m.metadata && "to_be_analysis" in (m.metadata as object)
      );

      if (importMsg?.metadata) {
        const meta = importMsg.metadata as Record<string, unknown>;

        if (meta.to_be_analysis) {
          setToBeAnalysis(meta.to_be_analysis as ToBEAnalysis);
        }

        if (meta.flowchart_as_is) {
          const asIs = meta.flowchart_as_is as FlowchartData;
          setFlowchartAsIs(asIs);
          if (asIs.nodes) setNodesAsIs(asIs.nodes);
          if (asIs.edges) setEdgesAsIs(asIs.edges);
        }

        if (meta.flowchart_to_be) {
          const toBe = meta.flowchart_to_be as FlowchartData;
          setFlowchartToBe(toBe);
          if (toBe.nodes) setNodesToBe(toBe.nodes);
          if (toBe.edges) setEdgesToBe(toBe.edges);
        }
      }
    } catch {
      // no-op
    } finally {
      setLoading(false);
    }
  }, [processId, setNodesAsIs, setEdgesAsIs, setNodesToBe, setEdgesToBe]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-48">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!toBeAnalysis) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center h-48 gap-2">
          <Bot className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground text-center">
            Análise TO-BE não disponível.
            <br />
            Importe um fluxo pré-mapeado para gerar a análise automaticamente.
          </p>
        </CardContent>
      </Card>
    );
  }

  const complexityColor = {
    low: "bg-foursys-success/15 text-foursys-success border border-foursys-success/30",
    medium: "bg-foursys-warning/15 text-foursys-warning border border-foursys-warning/30",
    high: "bg-foursys-danger/15 text-foursys-danger border border-foursys-danger/30",
  };

  const complexityLabel = {
    low: "Baixa",
    medium: "Média",
    high: "Alta",
  };

  const totalSavingHours = toBeAnalysis.automatable_steps.reduce(
    (sum, s) => sum + (s.saving_hours_monthly || 0),
    0
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-4">
        <Card>
          <CardContent className="p-4 text-center">
            <Zap className="h-5 w-5 mx-auto mb-1 text-primary" />
            <p className="text-2xl font-bold">
              {toBeAnalysis.automation_percentage}%
            </p>
            <p className="text-xs text-muted-foreground">Automatizável</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Clock className="h-5 w-5 mx-auto mb-1 text-primary" />
            <p className="text-2xl font-bold">{totalSavingHours}h</p>
            <p className="text-xs text-muted-foreground">Saving/mês</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Wrench className="h-5 w-5 mx-auto mb-1 text-primary" />
            <p className="text-2xl font-bold">
              {toBeAnalysis.estimated_dev_hours}h
            </p>
            <p className="text-xs text-muted-foreground">Dev estimado</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Layers className="h-5 w-5 mx-auto mb-1 text-primary" />
            <p className="text-2xl font-bold">
              {toBeAnalysis.automatable_steps.length}
            </p>
            <p className="text-xs text-muted-foreground">
              Etapas automatizáveis
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="suggestions">
        <TabsList variant="line">
          <TabsTrigger value="suggestions">Sugestões de Automação</TabsTrigger>
          <TabsTrigger value="flowcharts">Fluxogramas</TabsTrigger>
          <TabsTrigger value="phases">Fases de Implementação</TabsTrigger>
        </TabsList>

        <TabsContent value="suggestions" className="mt-4 space-y-4">
          {toBeAnalysis.recommended_stack && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Lightbulb className="h-4 w-4" />
                  Stack Recomendada
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm">{toBeAnalysis.recommended_stack}</p>
              </CardContent>
            </Card>
          )}

          {toBeAnalysis.quick_wins && toBeAnalysis.quick_wins.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Zap className="h-4 w-4 text-foursys-warning" />
                  Quick Wins
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1">
                  {toBeAnalysis.quick_wins.map((qw, i) => (
                    <li
                      key={i}
                      className="text-sm flex items-start gap-2"
                    >
                      <span className="text-foursys-warning font-medium shrink-0">
                        •
                      </span>
                      {qw}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <div className="space-y-3">
            <h3 className="text-sm font-medium flex items-center gap-2">
              <Bot className="h-4 w-4" />
              Etapas Automatizáveis
            </h3>
            {toBeAnalysis.automatable_steps.map((step, i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-mono text-muted-foreground">
                          #{step.step_order}
                        </span>
                        <Badge
                          className={`text-xs ${complexityColor[step.complexity]}`}
                        >
                          {complexityLabel[step.complexity]}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          {step.tool}
                        </Badge>
                      </div>
                      <p className="text-sm font-medium">
                        {step.automation_description}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1 line-through">
                        {step.original_description}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {step.justification}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-lg font-bold">
                        {step.saving_hours_monthly}h
                      </p>
                      <p className="text-xs text-muted-foreground">
                        saving/mês
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {toBeAnalysis.requires_human.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-medium flex items-center gap-2">
                <User className="h-4 w-4" />
                Etapas que Continuam Manuais
              </h3>
              {toBeAnalysis.requires_human.map((step, i) => (
                <Card key={i} className="bg-muted/30">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono text-muted-foreground">
                        #{step.step_order}
                      </span>
                    </div>
                    <p className="text-sm">{step.description}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {step.reason}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="flowcharts" className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">AS-IS (Atual)</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {flowchartAsIs && nodesAsIs.length > 0 ? (
                  <div style={{ height: 400 }}>
                    <ReactFlow
                      nodes={nodesAsIs}
                      edges={edgesAsIs}
                      onNodesChange={onNodesChangeAsIs}
                      onEdgesChange={onEdgesChangeAsIs}
                      fitView
                      attributionPosition="bottom-left"
                    >
                      <Controls />
                      <Background
                        variant={BackgroundVariant.Dots}
                        gap={16}
                        size={1}
                      />
                    </ReactFlow>
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-48 text-sm text-muted-foreground">
                    Fluxograma AS-IS não disponível
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  TO-BE (Automatizado)
                  <Badge variant="default" className="text-xs">
                    Sugestão IA
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {flowchartToBe && nodesToBe.length > 0 ? (
                  <div style={{ height: 400 }}>
                    <ReactFlow
                      nodes={nodesToBe}
                      edges={edgesToBe}
                      onNodesChange={onNodesChangeToBe}
                      onEdgesChange={onEdgesChangeToBe}
                      fitView
                      attributionPosition="bottom-left"
                    >
                      <Controls />
                      <Background
                        variant={BackgroundVariant.Dots}
                        gap={16}
                        size={1}
                      />
                    </ReactFlow>
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-48 text-sm text-muted-foreground">
                    Fluxograma TO-BE não disponível
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="phases" className="mt-4 space-y-3">
          {toBeAnalysis.implementation_phases &&
          toBeAnalysis.implementation_phases.length > 0 ? (
            toBeAnalysis.implementation_phases.map((phase, i) => (
              <Card key={i}>
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 text-primary font-bold shrink-0">
                    {phase.phase}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{phase.description}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold">
                      {phase.estimated_weeks} sem.
                    </p>
                    <p className="text-xs text-muted-foreground">estimado</p>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="flex items-center justify-center h-32 text-sm text-muted-foreground">
                Fases de implementação não disponíveis
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
