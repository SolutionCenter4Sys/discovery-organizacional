"use client";

import { useState, useEffect } from "react";
import { Sidebar } from "./sidebar";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { PanelLeft, LogOut } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { getSession, signOut, onAuthStateChange } from "@/lib/supabase-auth";
import { FoursysLogo } from "@/components/brand/foursys-logo";
import { Toaster } from "@/components/ui/sonner";

const BREADCRUMB_MAP: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/campaigns": "Áreas",
  "/catalog": "Catálogo",
  "/sistemas": "Sistemas",
  "/processes": "Processos",
  "/pipeline": "Pipeline",
  "/compare": "Comparar",
  "/report": "Relatório Executivo",
  "/simulator": "Simulador",
  "/settings": "Configurações",
};

function getBreadcrumb(pathname: string): string[] {
  const parts: string[] = [];

  if (BREADCRUMB_MAP[pathname]) {
    parts.push(BREADCRUMB_MAP[pathname]);
  } else if (pathname.startsWith("/areas/")) {
    parts.push("Áreas");
    parts.push("Detalhe da Área");
  } else if (pathname.startsWith("/processes/")) {
    parts.push("Processos");
    parts.push("Detalhe");
  } else if (pathname.startsWith("/chat/")) {
    parts.push("Entrevista");
  }

  return parts;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const breadcrumb = getBreadcrumb(pathname);

  useEffect(() => {
    getSession().then((session) => {
      setAuthenticated(!!session);
    });
    const { data } = onAuthStateChange((_event, session) => {
      setAuthenticated(!!session);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Public pages bypass shell gate — keep aligned with proxy PUBLIC_PAGE_PREFIXES (D-16)
  const isPublicPage =
    pathname === "/login" || pathname.startsWith("/d/");

  useEffect(() => {
    if (authenticated === false && !isPublicPage) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [authenticated, pathname, router, isPublicPage]);

  if (isPublicPage) {
    return <>{children}</>;
  }

  if (authenticated === null) {
    return (
      <div className="flex items-center justify-center h-screen bg-foursys-bg">
        <div className="animate-pulse">
          <FoursysLogo variant="mark" size="lg" />
        </div>
      </div>
    );
  }

  async function handleLogout() {
    await signOut();
    router.push("/login");
  }

  return (
    <div className="flex h-screen overflow-hidden bg-foursys-bg">
      {/* Desktop sidebar */}
      <div className="hidden md:flex">
        <Sidebar
          collapsed={collapsed}
          onToggle={() => setCollapsed(!collapsed)}
        />
      </div>

      {/* Mobile sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="w-60 p-0 bg-foursys-surface border-white/5"
          showCloseButton={false}
        >
          <SheetTitle className="sr-only">Navegação</SheetTitle>
          <Sidebar collapsed={false} onToggle={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-14 items-center gap-3 border-b border-white/5 bg-foursys-bg/80 backdrop-blur-md px-4 z-10">
          <Button
            variant="ghost"
            size="icon-sm"
            className="md:hidden text-foursys-text-muted hover:text-foursys-text hover:bg-white/5"
            onClick={() => setMobileOpen(true)}
          >
            <PanelLeft className="h-4 w-4" />
          </Button>

          <nav className="flex items-center gap-1.5 text-sm flex-1">
            <Link
              href="/dashboard"
              className="text-foursys-text-muted hover:text-foursys-text transition-colors"
              title="Dashboard"
            >
              <FoursysLogo variant="mark" size="sm" />
            </Link>
            {breadcrumb.map((item, i) => (
              <span key={i} className="flex items-center gap-1.5">
                <span className="text-foursys-text-dim">/</span>
                <span
                  className={
                    i === breadcrumb.length - 1
                      ? "font-medium text-foursys-text"
                      : "text-foursys-text-muted"
                  }
                >
                  {item}
                </span>
              </span>
            ))}
          </nav>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleLogout}
            title="Sair"
            className="text-foursys-text-muted hover:text-foursys-accent hover:bg-foursys-accent/10"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </header>

        <main className="flex-1 overflow-y-auto relative">{children}</main>
      </div>
      <Toaster />
    </div>
  );
}
