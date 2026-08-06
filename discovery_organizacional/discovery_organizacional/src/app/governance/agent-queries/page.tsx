"use client";

/**
 * Stub GOV-01 — governança de consultas do agente (sem lógica real).
 */
export default function AgentQueriesGovernancePage() {
  return (
    <div className="p-6 max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold text-foursys-text">
        Consultas do agente
      </h1>
      <p className="text-sm text-foursys-text-muted leading-relaxed">
        Painel de governança de consultas do agente — <strong>em breve</strong>.
        Neste milestone não há auditoria real, políticas nem métricas de custo
        LLM. O classificador de catálogo já existe em{" "}
        <code className="text-xs">POST /api/catalog/classify</code>; a
        governança administrativa fica para um milestone futuro.
      </p>
      <div className="rounded-lg border border-dashed border-white/15 bg-white/[0.02] p-8 text-center text-sm text-foursys-text-dim">
        Placeholder — nenhuma tabela ou rota de auditoria criada aqui.
      </div>
    </div>
  );
}
