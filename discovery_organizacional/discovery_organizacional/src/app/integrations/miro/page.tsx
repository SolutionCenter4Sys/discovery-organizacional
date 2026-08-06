"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, AlertCircle, Loader2, Link as LinkIcon } from "lucide-react";
import { getMiroStatus, type MiroStatusResponse } from "@/lib/supabase-queries";
import { MiroBetaBadge } from "@/components/miro/miro-beta-badge";
import {
  isMiroFeatureEnabled,
  MIRO_FEATURE_DISABLED_MESSAGE,
} from "@/lib/miro/feature";

const ERROR_MESSAGES: Record<string, string> = {
  disabled: MIRO_FEATURE_DISABLED_MESSAGE,
};

function MiroIntegrationInner() {
  const params = useSearchParams();
  const featureEnabled = isMiroFeatureEnabled();
  const [status, setStatus] = useState<MiroStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const ok = params.get("ok") === "1";
  const errorKey = params.get("error");
  const error =
    errorKey === "disabled" || !featureEnabled
      ? MIRO_FEATURE_DISABLED_MESSAGE
      : errorKey
        ? (ERROR_MESSAGES[errorKey] ?? errorKey)
        : null;

  useEffect(() => {
    getMiroStatus()
      .then(setStatus)
      .finally(() => setLoading(false));
  }, [ok, errorKey]);

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-4">
      <div>
        <h1 className="text-2xl font-bold gradient-text flex items-center gap-2">
          Integração com Miro
          <MiroBetaBadge />
        </h1>
        <p className="text-sm text-foursys-text-muted mt-1">
          {featureEnabled
            ? "Conecte sua conta Miro para importar frames como fluxogramas."
            : MIRO_FEATURE_DISABLED_MESSAGE}
        </p>
      </div>

      {!featureEnabled && (
        <Card className="border-foursys-warning/30 bg-foursys-warning/5">
          <CardContent className="p-4 text-sm text-foursys-warning">
            {MIRO_FEATURE_DISABLED_MESSAGE}
          </CardContent>
        </Card>
      )}

      {featureEnabled && ok && (
        <Card className="border-foursys-success/30 bg-foursys-success/5">
          <CardContent className="p-4 flex items-center gap-2 text-sm">
            <CheckCircle2 className="h-5 w-5 text-foursys-success" />
            Conexão concluída com sucesso.
          </CardContent>
        </Card>
      )}

      {featureEnabled && error && (
        <Card className="border-foursys-danger/30 bg-foursys-danger/5">
          <CardContent className="p-4 flex items-start gap-2 text-sm">
            <AlertCircle className="h-5 w-5 text-foursys-danger shrink-0" />
            <div>
              <p className="font-medium text-foursys-text">
                Falha ao conectar.
              </p>
              <p className="text-xs text-foursys-text-muted">{error}</p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-5 space-y-3">
          {!featureEnabled ? (
            <p className="text-sm text-foursys-text-muted">
              OAuth e importação de frames estão pausados. Fluxos já importados
              continuam visíveis no editor.
            </p>
          ) : loading ? (
            <div className="flex items-center gap-2 text-sm text-foursys-text-muted">
              <Loader2 className="h-4 w-4 animate-spin" />
              Verificando status…
            </div>
          ) : status?.configured === false ? (
            <p className="text-sm text-foursys-warning">
              A integração não está configurada neste ambiente. Defina{" "}
              <code>MIRO_CLIENT_ID</code>, <code>MIRO_CLIENT_SECRET</code> e{" "}
              <code>MIRO_REDIRECT_URI</code>.
            </p>
          ) : status?.authenticated ? (
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2 text-foursys-success">
                <CheckCircle2 className="h-4 w-4" />
                Conta conectada.
              </div>
              {status.teamId && (
                <p className="text-xs text-foursys-text-muted">
                  team_id: <code>{status.teamId}</code>
                </p>
              )}
              <a
                href="/api/miro/auth/start"
                className="inline-flex items-center gap-1 rounded-md border border-foursys-text-muted/40 px-3 py-1.5 text-xs font-medium text-foursys-text hover:bg-foursys-surface-2 transition-colors"
              >
                <LinkIcon className="h-3.5 w-3.5" />
                Reautenticar
              </a>
            </div>
          ) : (
            <div className="space-y-2 text-sm">
              <p className="text-foursys-text-muted">
                Nenhuma conta Miro conectada ao seu usuário.
              </p>
              <a
                href="/api/miro/auth/start"
                className="inline-flex items-center gap-1 rounded-md bg-foursys-accent px-3 py-1.5 text-xs font-medium text-foursys-text hover:bg-foursys-accent-hover transition-colors"
              >
                <LinkIcon className="h-3.5 w-3.5" />
                Conectar Miro
              </a>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function MiroIntegrationPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <MiroIntegrationInner />
    </Suspense>
  );
}
