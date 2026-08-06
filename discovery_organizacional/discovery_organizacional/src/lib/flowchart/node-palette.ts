/**
 * Paleta central de tipos de nó do editor React Flow.
 *
 * Define cores (Feature 02.04), ícones (lucide-react) e rótulos por tipo.
 * Cada token resolve para uma CSS var definida em `src/app/globals.css` —
 * mantém a renderização consistente entre tema dark e light.
 */
import type { FlowNodeType } from "@/types";
import {
  Circle,
  CircleDot,
  Square,
  Diamond,
  Layers,
  Database,
  FileText,
  Rows3,
  type LucideIcon,
} from "lucide-react";

export interface NodePaletteEntry {
  type: FlowNodeType;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  /** CSS var consumida via `style={{ background: 'var(--flow-node-XX)' }}`. */
  colorVar: string;
  borderVar: string;
  defaultLabel: string;
}

export const NODE_PALETTE: Record<FlowNodeType, NodePaletteEntry> = {
  start: {
    type: "start",
    label: "Início",
    shortLabel: "Início",
    icon: Circle,
    colorVar: "var(--flow-node-start)",
    borderVar: "var(--flow-node-start-border)",
    defaultLabel: "Início",
  },
  end: {
    type: "end",
    label: "Fim",
    shortLabel: "Fim",
    icon: CircleDot,
    colorVar: "var(--flow-node-end)",
    borderVar: "var(--flow-node-end-border)",
    defaultLabel: "Fim",
  },
  action: {
    type: "action",
    label: "Ação / Atividade",
    shortLabel: "Ação",
    icon: Square,
    colorVar: "var(--flow-node-action)",
    borderVar: "var(--flow-node-action-border)",
    defaultLabel: "Nova ação",
  },
  decision: {
    type: "decision",
    label: "Decisão",
    shortLabel: "Decisão",
    icon: Diamond,
    colorVar: "var(--flow-node-decision)",
    borderVar: "var(--flow-node-decision-border)",
    defaultLabel: "Decisão?",
  },
  subprocess: {
    type: "subprocess",
    label: "Subprocesso",
    shortLabel: "Subproc.",
    icon: Layers,
    colorVar: "var(--flow-node-subprocess)",
    borderVar: "var(--flow-node-subprocess-border)",
    defaultLabel: "Subprocesso",
  },
  system: {
    type: "system",
    label: "Sistema",
    shortLabel: "Sistema",
    icon: Database,
    colorVar: "var(--flow-node-system)",
    borderVar: "var(--flow-node-system-border)",
    defaultLabel: "Sistema",
  },
  data: {
    type: "data",
    label: "Dado / Artefato",
    shortLabel: "Dado",
    icon: FileText,
    colorVar: "var(--flow-node-data)",
    borderVar: "var(--flow-node-data-border)",
    defaultLabel: "Dado",
  },
  denseCard: {
    type: "denseCard",
    label: "Card denso (Miro)",
    shortLabel: "Card",
    icon: Layers,
    colorVar: "var(--flow-node-action)",
    borderVar: "var(--flow-node-action-border)",
    defaultLabel: "Card",
  },
  lane: {
    type: "lane",
    label: "Lane (área)",
    shortLabel: "Lane",
    icon: Rows3,
    colorVar: "var(--flow-node-lane)",
    borderVar: "var(--flow-node-lane-border)",
    defaultLabel: "Nova lane",
  },
};

/** Tipos exibidos na paleta lateral (lane fica em ação separada do toolbar). */
export const DRAGGABLE_NODE_TYPES: FlowNodeType[] = [
  "start",
  "action",
  "decision",
  "subprocess",
  "system",
  "data",
  "end",
];
