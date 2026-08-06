"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FolderSearch,
  TrendingUp,
  DollarSign,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useCountUp } from "@/lib/hooks/use-count-up";

interface KpiCardsProps {
  totalProcesses: number;
  completedProcesses: number;
  totalRoiAnnual: number;
  realRoiAnnual: number;
}

interface KpiCardData {
  title: string;
  rawValue: number;
  format: "int" | "decimal" | "currency" | "percent";
  subtitle: string;
  icon: typeof FolderSearch;
  hero?: boolean;
}

function formatValue(value: number, format: KpiCardData["format"]): string {
  if (format === "int") return Math.round(value).toString();
  if (format === "decimal") return value.toFixed(2);
  if (format === "percent") return `${Math.round(value)}%`;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(value);
}

function KpiCard({ card }: { card: KpiCardData }) {
  const displayValue = useCountUp(card.rawValue, 800);
  const Icon = card.icon;

  return (
    <Card
      className={cn(
        "relative overflow-hidden transition-all hover:-translate-y-0.5",
        card.hero && "glow-border"
      )}
    >
      {card.hero && (
        <div
          aria-hidden="true"
          className="absolute -top-10 -right-10 h-32 w-32 rounded-full blur-3xl opacity-20 bg-foursys-accent"
        />
      )}
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-xs font-medium tracking-wider text-foursys-text-muted uppercase">
          {card.title}
        </CardTitle>
        <Icon
          className={cn(
            "h-4 w-4",
            card.hero ? "text-foursys-accent" : "text-foursys-text-dim"
          )}
        />
      </CardHeader>
      <CardContent>
        <div
          className={cn(
            "text-3xl font-black tabular-nums tracking-tight",
            card.hero ? "text-foursys-accent" : "text-foursys-text"
          )}
        >
          {formatValue(displayValue, card.format)}
        </div>
        <p className="text-xs text-foursys-text-muted mt-1">{card.subtitle}</p>
      </CardContent>
    </Card>
  );
}

export function KpiCards({
  totalProcesses,
  completedProcesses,
  totalRoiAnnual,
  realRoiAnnual,
}: KpiCardsProps) {
  const cards: KpiCardData[] = [
    {
      title: "Processos Mapeados",
      rawValue: totalProcesses,
      format: "int",
      subtitle: `${completedProcesses} concluídos`,
      icon: FolderSearch,
    },
    {
      title: "ROI Real",
      rawValue: realRoiAnnual,
      format: "currency",
      subtitle: "em produção",
      icon: Zap,
      hero: true,
    },
    {
      title: "ROI Potencial",
      rawValue: totalRoiAnnual,
      format: "currency",
      subtitle: "saving estimado total",
      icon: DollarSign,
    },
    {
      title: "Taxa de Conclusão",
      rawValue:
        totalProcesses > 0
          ? (completedProcesses / totalProcesses) * 100
          : 0,
      format: "percent",
      subtitle: "processos concluídos",
      icon: TrendingUp,
    },
  ];

  return (
    <div className="relative z-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <KpiCard key={card.title} card={card} />
      ))}
    </div>
  );
}
