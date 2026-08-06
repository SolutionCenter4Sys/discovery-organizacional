"use client";

import { useEffect, useState } from "react";
import { use } from "react";
import { useRouter } from "next/navigation";
import { getCampaignBySlug, createProcess } from "@/lib/supabase-queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Loader2, Zap, MessageSquare, ClipboardList } from "lucide-react";
import type { Campaign } from "@/types";

export default function PublicDiscoveryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    getCampaignBySlug(slug).then((c) => {
      if (c) {
        setCampaign(c);
      } else {
        setNotFound(true);
      }
      setLoading(false);
    });
  }, [slug]);

  async function handleStart() {
    if (!name.trim()) return;
    setStarting(true);

    try {
      const process = await createProcess({
        campaign_id: campaign!.id,
        process_name: "",
      });

      router.push(
        `/login?next=${encodeURIComponent(`/chat/${process.id}`)}`
      );
    } catch {
      setStarting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-muted/30">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (notFound || !campaign) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-muted/30">
        <Card className="max-w-sm mx-4">
          <CardContent className="p-6 text-center">
            <p className="text-muted-foreground">
              Link de discovery não encontrado ou expirado.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isQuick = campaign.mode === "quick";

  return (
    <div className="flex items-center justify-center min-h-screen bg-muted/30 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Zap className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-xl">Discovery Organizacional</CardTitle>
          <CardDescription className="mt-2">
            {campaign.name} — {campaign.area}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg bg-muted/50 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              {isQuick ? (
                <>
                  <ClipboardList className="h-4 w-4" />
                  Quick Scan (~5 minutos)
                </>
              ) : (
                <>
                  <MessageSquare className="h-4 w-4" />
                  Entrevista Completa (~20 minutos)
                </>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {isQuick
                ? "Responda algumas perguntas rápidas sobre seu processo para o time de Eficiência & Processos mapear oportunidades."
                : "Uma IA vai conduzir uma entrevista sobre seu processo de trabalho. Responda naturalmente, como se estivesse conversando com um colega."}
            </p>
          </div>

          {campaign.description && (
            <p className="text-sm text-muted-foreground">
              {campaign.description}
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="name">Seu nome *</Label>
            <Input
              id="name"
              placeholder="Nome completo"
              value={name}
              onChange={(e) => setName((e.target as HTMLInputElement).value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Seu e-mail</Label>
            <Input
              id="email"
              type="email"
              placeholder="seu@email.com"
              value={email}
              onChange={(e) => setEmail((e.target as HTMLInputElement).value)}
            />
          </div>

          <Button
            className="w-full"
            size="lg"
            onClick={handleStart}
            disabled={starting || !name.trim()}
          >
            {starting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Iniciar"
            )}
          </Button>

          <p className="text-xs text-center text-muted-foreground">
            Suas respostas serão usadas pela equipe de Eficiência & Processos
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
