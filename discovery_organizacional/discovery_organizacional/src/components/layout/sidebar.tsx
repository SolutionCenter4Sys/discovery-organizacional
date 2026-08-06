"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { FoursysLogo } from "@/components/brand/foursys-logo";
import {
  LayoutDashboard,
  FolderSearch,
  Settings,
  PanelLeftClose,
  PanelLeft,
  Building2,
  Kanban,
  BarChart2,
  Calculator,
  GitCompareArrows,
  Library,
  Database,
  Coins,
  Shield,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useTokensModuleEnabled } from "@/hooks/use-tokens-module-enabled";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

function buildNavSections(tokensEnabled: boolean): NavSection[] {
  const governancaItems: NavItem[] = [
    { label: "Catálogo", href: "/catalog", icon: Library },
    { label: "Sistemas", href: "/sistemas", icon: Database },
    {
      label: "Consultas do agente",
      href: "/governance/agent-queries",
      icon: Shield,
    },
  ];
  if (tokensEnabled) {
    governancaItems.splice(2, 0, {
      label: "Tokens",
      href: "/tokens",
      icon: Coins,
    });
  }

  return [
    {
      title: "",
      items: [{ label: "Dashboard", href: "/dashboard", icon: LayoutDashboard }],
    },
    {
      title: "COLETA",
      items: [
        { label: "Áreas", href: "/campaigns", icon: Building2 },
        { label: "Processos", href: "/processes", icon: FolderSearch },
      ],
    },
    {
      title: "GOVERNANÇA",
      items: governancaItems,
    },
    {
      title: "ANÁLISE",
      items: [
        { label: "Pipeline", href: "/pipeline", icon: Kanban },
        { label: "Comparar", href: "/compare", icon: GitCompareArrows },
      ],
    },
    {
      title: "DECISÃO",
      items: [
        { label: "Resumo", href: "/report", icon: BarChart2 },
        { label: "Simulador", href: "/simulator", icon: Calculator },
      ],
    },
    {
      title: "",
      items: [{ label: "Configurações", href: "/settings", icon: Settings }],
    },
  ];
}
export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const tokensEnabled = useTokensModuleEnabled();
  const navSections = useMemo(
    () => buildNavSections(tokensEnabled === true),
    [tokensEnabled]
  );
  return (
    <aside
      className={cn(
        "flex flex-col border-r border-white/5 bg-foursys-surface text-foursys-text transition-all duration-200",
        collapsed ? "w-16" : "w-60"
      )}
    >
      <div className="flex h-14 items-center border-b border-white/5 px-3 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {collapsed ? (
            <FoursysLogo variant="mark" size="md" />
          ) : (
            <FoursysLogo variant="full" theme="dark" size="md" />
          )}
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          className="ml-auto shrink-0 text-foursys-text-muted hover:text-foursys-text hover:bg-white/5"
          onClick={onToggle}
        >
          {collapsed ? (
            <PanelLeft className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </Button>
      </div>

      <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
        {navSections.map((section, sIdx) => (
          <div key={sIdx}>
            {section.title && !collapsed && (
              <p className="px-3 pt-4 pb-1 text-[10px] font-semibold tracking-[0.12em] text-foursys-text-dim uppercase">
                {section.title}
              </p>
            )}
            {section.title && collapsed && <div className="h-3" />}
            {section.items.map((item) => {
              const isActive =
                pathname === item.href ||
                pathname.startsWith(item.href + "/") ||
                (item.href === "/campaigns" && pathname.startsWith("/areas/"));
              return (
                <Link key={item.href} href={item.href}>
                  <span
                    className={cn(
                      "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-foursys-primary/20 text-foursys-text"
                        : "text-foursys-text-muted hover:bg-white/5 hover:text-foursys-text"
                    )}
                  >
                    {isActive && (
                      <span
                        className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-foursys-accent"
                        aria-hidden="true"
                      />
                    )}
                    <item.icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isActive
                          ? "text-foursys-accent"
                          : "text-foursys-text-muted"
                      )}
                    />
                    {!collapsed && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-white/5 p-3">
        {!collapsed ? (
          <div className="flex flex-col gap-0.5">
            <p className="text-[10px] font-semibold tracking-[0.1em] text-foursys-text-dim uppercase">
              Orchestra
            </p>
            <p className="text-xs text-foursys-text-muted">
              Governança de Processos
            </p>
          </div>
        ) : (
          <div className="flex justify-center">
            <FoursysLogo variant="mark" size="sm" />
          </div>
        )}
      </div>
    </aside>
  );
}
