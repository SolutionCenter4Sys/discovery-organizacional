/**
 * Matriz canônica de casos de uso do Orchestra para regressão.
 * Fonte: .cursor/docs/screens/ + src/app/api/
 */

export type UseCasePriority = "critical" | "high" | "medium" | "low";
export type UseCasePersona = "admin" | "analista" | "respondente";

export interface UseCase {
  id: string;
  domain: string;
  persona: UseCasePersona | `${UseCasePersona}|${UseCasePersona}`;
  journey: string;
  screens: string[];
  apis: string[];
  priority: UseCasePriority;
  /** Glob patterns de arquivos de teste que cobrem este caso */
  testPatterns: string[];
}

export const USE_CASES: UseCase[] = [
  // Auth
  { id: "UC-AUTH-01", domain: "auth", persona: "analista", journey: "Login email/senha", screens: ["/login"], apis: ["POST /api/auth/session"], priority: "critical", testPatterns: ["src/app/api/auth/session/route.test.ts"] },
  { id: "UC-AUTH-02", domain: "auth", persona: "analista", journey: "Signup nova conta", screens: ["/login"], apis: ["POST /api/auth/session"], priority: "high", testPatterns: ["src/app/api/auth/session/route.test.ts"] },
  { id: "UC-AUTH-03", domain: "auth", persona: "analista", journey: "Logout", screens: ["app-shell"], apis: ["DELETE /api/auth/session"], priority: "high", testPatterns: ["src/app/api/auth/session/route.test.ts"] },
  { id: "UC-AUTH-04", domain: "auth", persona: "respondente", journey: "Login pós-link público", screens: ["/d/[slug]", "/login", "/chat/[processId]"], apis: ["POST /api/processes", "POST /api/auth/session"], priority: "critical", testPatterns: ["src/app/api/campaigns/by-slug/**/route.test.ts", "src/app/api/processes/route.test.ts"] },
  { id: "UC-AUTH-05", domain: "auth", persona: "admin", journey: "Gestão RBAC usuários", screens: ["/settings"], apis: ["GET /api/users", "PATCH /api/users"], priority: "high", testPatterns: ["src/app/api/users/route.test.ts"] },

  // Campaigns
  { id: "UC-CAMP-01", domain: "campaigns", persona: "analista", journey: "Listar áreas", screens: ["/campaigns"], apis: ["GET /api/campaigns"], priority: "critical", testPatterns: ["src/app/api/campaigns/route.test.ts"] },
  { id: "UC-CAMP-02", domain: "campaigns", persona: "analista", journey: "Criar área", screens: ["/campaigns"], apis: ["POST /api/campaigns"], priority: "critical", testPatterns: ["src/app/api/campaigns/route.test.ts"] },
  { id: "UC-CAMP-03", domain: "campaigns", persona: "analista", journey: "Editar área", screens: ["/campaigns", "/areas/[id]"], apis: ["PATCH /api/campaigns/{id}"], priority: "high", testPatterns: ["src/app/api/campaigns/[id]/route.test.ts"] },
  { id: "UC-CAMP-04", domain: "campaigns", persona: "analista", journey: "Excluir área", screens: ["/campaigns"], apis: ["DELETE /api/campaigns/{id}"], priority: "medium", testPatterns: ["src/app/api/campaigns/[id]/route.test.ts"] },
  { id: "UC-CAMP-05", domain: "campaigns", persona: "analista", journey: "Hub da área", screens: ["/areas/[id]"], apis: ["GET /api/campaigns/{id}", "GET /api/processes/by-campaign/{id}"], priority: "critical", testPatterns: ["src/app/api/campaigns/[id]/route.test.ts", "src/app/api/processes/by-campaign/**/route.test.ts"] },
  { id: "UC-CAMP-06", domain: "campaigns", persona: "analista", journey: "Batch processos na área", screens: ["/areas/[id]"], apis: ["POST /api/processes/batch"], priority: "high", testPatterns: ["src/app/api/processes/batch/route.test.ts"] },
  { id: "UC-CAMP-07", domain: "campaigns", persona: "respondente", journey: "Onboarding link público", screens: ["/d/[slug]"], apis: ["GET /api/campaigns/by-slug/{slug}", "POST /api/processes"], priority: "critical", testPatterns: ["src/app/api/campaigns/by-slug/**/route.test.ts"] },

  // Processes
  { id: "UC-PROC-01", domain: "processes", persona: "analista", journey: "Listar processos", screens: ["/processes"], apis: ["GET /api/processes"], priority: "critical", testPatterns: ["src/app/api/processes/route.test.ts"] },
  { id: "UC-PROC-02", domain: "processes", persona: "analista", journey: "Excluir processo", screens: ["/processes"], apis: ["DELETE /api/processes/{id}"], priority: "high", testPatterns: ["src/app/api/processes/[id]/route.test.ts"] },
  { id: "UC-PROC-03", domain: "processes", persona: "analista", journey: "Export CSV/XLSX client", screens: ["/processes"], apis: [], priority: "medium", testPatterns: [] },
  { id: "UC-PROC-04", domain: "processes", persona: "analista", journey: "Criar processo manual", screens: ["/processes/new"], apis: ["POST /api/processes/blank"], priority: "critical", testPatterns: ["src/app/api/processes/blank/route.test.ts"] },
  { id: "UC-PROC-05", domain: "processes", persona: "analista", journey: "Criar por descrição IA", screens: ["/processes/new"], apis: ["POST /api/processes/from-description"], priority: "high", testPatterns: ["src/app/api/processes/from-description/route.test.ts"] },
  { id: "UC-PROC-06", domain: "processes", persona: "analista", journey: "Criar com import visual", screens: ["/processes/new"], apis: ["POST /api/processes/blank", "POST /api/processes/from-import"], priority: "critical", testPatterns: ["src/app/api/processes/from-import/route.test.ts"] },
  { id: "UC-PROC-07", domain: "processes", persona: "analista", journey: "Criar from-documents", screens: ["/processes/new"], apis: ["POST /api/processes/from-documents"], priority: "critical", testPatterns: ["src/app/api/processes/from-documents/route.test.ts"] },
  { id: "UC-PROC-08", domain: "processes", persona: "analista", journey: "Criar preparado Miro", screens: ["/processes/new"], apis: ["POST /api/processes/blank"], priority: "medium", testPatterns: ["src/app/api/processes/blank/route.test.ts"] },
  { id: "UC-PROC-09", domain: "processes", persona: "analista", journey: "Hub discovery completo", screens: ["/processes/[id]"], apis: ["GET /api/processes/{id}", "GET /api/responses/{id}"], priority: "critical", testPatterns: ["src/app/api/processes/[id]/route.test.ts", "src/app/api/responses/[processId]/route.test.ts", "src/lib/completeness.test.ts", "e2e/smoke/flowchart-editor.spec.ts"] },
  { id: "UC-PROC-10", domain: "processes", persona: "analista", journey: "Atualizar metadados", screens: ["/processes/[id]"], apis: ["PATCH /api/processes/{id}"], priority: "high", testPatterns: ["src/app/api/processes/[id]/route.test.ts"] },
  { id: "UC-PROC-11", domain: "processes", persona: "analista", journey: "Automação prefill IA", screens: ["/processes/[id]"], apis: ["POST /api/processes/{id}/automation-prefill"], priority: "high", testPatterns: ["src/app/api/processes/[id]/automation-prefill/route.test.ts"] },
  { id: "UC-PROC-12", domain: "processes", persona: "analista", journey: "Export XLSX multi-processo", screens: ["/processes"], apis: ["POST /api/processes/full-export"], priority: "medium", testPatterns: ["src/app/api/processes/full-export/route.test.ts"] },

  // Discovery chat
  { id: "UC-DISC-01", domain: "discovery", persona: "respondente", journey: "Quick Scan entrevista", screens: ["/chat/[processId]"], apis: ["POST /api/chat", "POST /api/chat-messages", "POST /api/responses/upsert"], priority: "critical", testPatterns: ["src/app/api/chat/route.test.ts", "src/app/api/chat-messages/route.test.ts", "src/app/api/responses/upsert/route.test.ts"] },
  { id: "UC-DISC-02", domain: "discovery", persona: "respondente", journey: "Deep Discovery", screens: ["/chat/[processId]"], apis: ["POST /api/chat", "POST /api/responses/upsert", "POST /api/scores/upsert"], priority: "critical", testPatterns: ["src/app/api/chat/route.test.ts", "src/app/api/responses/upsert/route.test.ts", "src/app/api/scores/upsert/route.test.ts"] },
  { id: "UC-DISC-03", domain: "discovery", persona: "analista", journey: "Re-Discovery", screens: ["/chat/[processId]"], apis: ["POST /api/chat"], priority: "medium", testPatterns: ["src/app/api/chat/route.test.ts"] },
  { id: "UC-DISC-04", domain: "discovery", persona: "respondente", journey: "Upload doc na entrevista", screens: ["/chat/[processId]"], apis: ["POST /api/document-analysis"], priority: "high", testPatterns: ["src/app/api/document-analysis/route.test.ts"] },

  // Documents
  { id: "UC-DOC-01", domain: "documents", persona: "analista", journey: "Upload documento no hub", screens: ["/processes/[id]"], apis: ["POST /api/document-analysis"], priority: "critical", testPatterns: ["src/app/api/document-analysis/route.test.ts", "src/lib/documents/*.test.ts"] },
  { id: "UC-DOC-02", domain: "documents", persona: "analista", journey: "Listar/baixar documentos", screens: ["/processes/[id]"], apis: ["GET /api/processes/{id}/documents"], priority: "high", testPatterns: ["src/app/api/processes/[id]/documents/**/route.test.ts"] },
  { id: "UC-DOC-03", domain: "documents", persona: "analista", journey: "Reanalisar documento", screens: ["/processes/[id]"], apis: ["POST .../reanalyze"], priority: "medium", testPatterns: ["src/app/api/processes/[id]/documents/[doc_id]/reanalyze/route.test.ts"] },
  { id: "UC-DOC-04", domain: "documents", persona: "analista", journey: "Gerar fluxograma from-docs", screens: ["/processes/[id]"], apis: ["POST .../generate-from-docs"], priority: "critical", testPatterns: ["src/app/api/processes/[id]/flowchart/generate-from-docs/route.test.ts"] },
  { id: "UC-DOC-05", domain: "documents", persona: "analista", journey: "Análise vídeo", screens: ["screen-recorder"], apis: ["POST /api/video-analysis"], priority: "medium", testPatterns: ["src/app/api/video-analysis/route.test.ts"] },

  // Flowchart editor
  { id: "UC-FLOW-01", domain: "flowchart", persona: "analista", journey: "Bootstrap canvas branco", screens: ["/processes/[id]"], apis: ["POST .../start-blank"], priority: "critical", testPatterns: ["src/app/api/processes/[id]/flowchart/start-blank/route.test.ts"] },
  { id: "UC-FLOW-02", domain: "flowchart", persona: "analista", journey: "Editar grafo AS-IS", screens: ["/processes/[id]"], apis: ["PUT .../reactflow", "GET|PUT .../draft"], priority: "critical", testPatterns: ["src/app/api/processes/[id]/flowchart/reactflow/route.test.ts", "src/app/api/processes/[id]/flowchart/draft/route.test.ts", "src/lib/flowchart/reactflow-serialization.test.ts", "e2e/smoke/flowchart-editor.spec.ts"] },
  { id: "UC-FLOW-03", domain: "flowchart", persona: "analista", journey: "Conflito autosave 409", screens: ["/processes/[id]"], apis: ["PUT .../reactflow"], priority: "high", testPatterns: ["src/hooks/use-flow-autosave.test.ts"] },
  { id: "UC-FLOW-04", domain: "flowchart", persona: "analista", journey: "Publicar versão", screens: ["/processes/[id]"], apis: ["POST .../publish"], priority: "critical", testPatterns: ["src/app/api/processes/[id]/flowchart/publish/route.test.ts"] },
  { id: "UC-FLOW-05", domain: "flowchart", persona: "analista", journey: "Layout Dagre", screens: ["/processes/[id]"], apis: ["POST .../layout"], priority: "high", testPatterns: ["src/app/api/processes/[id]/flowchart/layout/route.test.ts", "src/lib/flowchart/layout-dagre.test.ts"] },
  { id: "UC-FLOW-06", domain: "flowchart", persona: "analista", journey: "Modos visualização", screens: ["/processes/[id]"], apis: ["PATCH .../view-mode"], priority: "high", testPatterns: ["src/app/api/processes/[id]/flowchart/view-mode/route.test.ts"] },
  { id: "UC-FLOW-07", domain: "flowchart", persona: "analista", journey: "Swim lanes CRUD", screens: ["/processes/[id]"], apis: ["GET|POST .../lanes", "PUT|DELETE .../lanes/{laneId}"], priority: "medium", testPatterns: ["src/app/api/processes/[id]/flowchart/lanes/route.test.ts", "src/app/api/processes/[id]/flowchart/lanes/[laneId]/route.test.ts"] },
  { id: "UC-FLOW-08", domain: "flowchart", persona: "analista", journey: "Comentários por nó", screens: ["/processes/[id]"], apis: ["GET|POST .../comments", "PUT|DELETE .../comments/{commentId}"], priority: "medium", testPatterns: ["src/app/api/processes/[id]/flowchart/comments/route.test.ts", "src/app/api/processes/[id]/flowchart/comments/[commentId]/route.test.ts"] },
  { id: "UC-FLOW-09", domain: "flowchart", persona: "analista", journey: "Histórico versões", screens: ["/processes/[id]"], apis: ["GET .../versions", "GET .../versions/{version}"], priority: "high", testPatterns: ["src/app/api/processes/[id]/flowchart/versions/route.test.ts", "src/app/api/processes/[id]/flowchart/versions/[version]/route.test.ts"] },
  { id: "UC-FLOW-10", domain: "flowchart", persona: "analista", journey: "Export Mermaid/MD", screens: ["/processes/[id]"], apis: ["GET .../export"], priority: "medium", testPatterns: ["src/app/api/processes/[id]/flowchart/export/route.test.ts"] },
  { id: "UC-FLOW-11", domain: "flowchart", persona: "analista", journey: "BPM lint no editor", screens: ["/processes/[id]"], apis: [], priority: "medium", testPatterns: ["src/lib/flowchart/import-round-trip.test.ts"] },
  { id: "UC-FLOW-12", domain: "flowchart", persona: "analista", journey: "Migrar Mermaid legado", screens: ["/processes/[id]"], apis: ["POST .../migrate"], priority: "low", testPatterns: ["src/app/api/processes/[id]/flowchart/migrate/route.test.ts"] },
  { id: "UC-FLOW-13", domain: "flowchart", persona: "analista", journey: "Metadados consolidados", screens: ["/processes/[id]"], apis: ["PATCH .../fields"], priority: "medium", testPatterns: ["src/app/api/processes/[id]/flowchart/fields/route.test.ts"] },

  // Flowchart IA
  { id: "UC-FLOW-IA-01", domain: "flowchart_ia", persona: "analista", journey: "Pipeline validate/review", screens: ["/processes/[id]"], apis: ["POST .../validate-input", "POST .../review"], priority: "high", testPatterns: ["src/app/api/processes/[id]/flowchart/validate-input/route.test.ts", "src/app/api/processes/[id]/flowchart/review/route.test.ts"] },
  { id: "UC-FLOW-IA-02", domain: "flowchart_ia", persona: "analista", journey: "Aprovar geração IA", screens: ["/processes/[id]"], apis: ["POST .../approve"], priority: "high", testPatterns: ["src/app/api/processes/[id]/flowchart/approve/route.test.ts"] },
  { id: "UC-FLOW-IA-03", domain: "flowchart_ia", persona: "analista", journey: "Chat refinamento fluxograma", screens: ["/processes/[id]"], apis: ["GET|POST .../chat"], priority: "high", testPatterns: ["src/app/api/processes/[id]/flowchart/chat/route.test.ts"] },

  // Import
  { id: "UC-IMPORT-01", domain: "import", persona: "analista", journey: "Import visual preview/apply", screens: ["/processes/[id]"], apis: ["POST .../upload-document", "POST .../apply"], priority: "critical", testPatterns: ["src/app/api/processes/[id]/flowchart/upload-document/**/route.test.ts", "src/lib/import/**/*.test.ts"] },
  { id: "UC-IMPORT-02", domain: "import", persona: "analista", journey: "Topologia inválida 422", screens: ["/processes/[id]"], apis: ["POST .../apply"], priority: "high", testPatterns: ["src/lib/import/fidelity/validate-topology.test.ts", "src/lib/import-api-error.test.ts"] },
  { id: "UC-IMPORT-03", domain: "import", persona: "analista", journey: "Batch import legado", screens: [], apis: ["POST /api/batch-import"], priority: "low", testPatterns: ["src/app/api/batch-import/route.test.ts"] },

  // Miro
  { id: "UC-MIRO-01", domain: "miro", persona: "analista", journey: "OAuth Miro", screens: ["/integrations/miro"], apis: ["GET /api/miro/auth/start", "GET /api/miro/auth/callback", "GET /api/miro/status", "GET /api/miro/boards"], priority: "medium", testPatterns: ["src/lib/miro/feature.test.ts", "src/app/api/miro/status/route.test.ts", "src/app/api/miro/auth/start/route.test.ts", "src/app/api/miro/auth/callback/route.test.ts", "src/app/api/miro/boards/route.test.ts"] },
  { id: "UC-MIRO-02", domain: "miro", persona: "analista", journey: "Import frame Miro", screens: ["/processes/[id]"], apis: ["GET /api/miro/boards/{boardId}/frames", "POST .../import-miro"], priority: "medium", testPatterns: ["src/lib/miro/normalizer.test.ts", "src/app/api/miro/boards/[boardId]/frames/route.test.ts", "src/app/api/processes/[id]/flowchart/import-miro/route.test.ts"] },

  // Catalog
  { id: "UC-CAT-01", domain: "catalog", persona: "analista", journey: "CRUD sistemas", screens: ["/catalog"], apis: ["GET|POST /api/catalog/systems", "PATCH|DELETE /api/catalog/systems/{id}"], priority: "high", testPatterns: ["src/app/api/catalog/systems/route.test.ts", "src/app/api/catalog/systems/[id]/route.test.ts"] },
  { id: "UC-CAT-02", domain: "catalog", persona: "analista", journey: "CRUD áreas catálogo", screens: ["/catalog"], apis: ["GET|POST /api/catalog/areas", "PATCH|DELETE /api/catalog/areas/{id}"], priority: "high", testPatterns: ["src/app/api/catalog/areas/route.test.ts", "src/app/api/catalog/areas/[id]/route.test.ts"] },
  { id: "UC-CAT-03", domain: "catalog", persona: "analista", journey: "CRUD responsáveis", screens: ["/catalog"], apis: ["GET|POST /api/catalog/responsibles", "PATCH|DELETE /api/catalog/responsibles/{id}"], priority: "high", testPatterns: ["src/app/api/catalog/responsibles/route.test.ts", "src/app/api/catalog/responsibles/[id]/route.test.ts"] },
  { id: "UC-CAT-04", domain: "catalog", persona: "analista", journey: "Uso cross-processo sistemas", screens: ["/sistemas"], apis: ["GET /api/catalog/systems/usage"], priority: "medium", testPatterns: ["src/app/api/catalog/systems/usage/route.test.ts"] },

  // Analytics
  { id: "UC-ANALYTICS-01", domain: "analytics", persona: "analista", journey: "Dashboard executivo", screens: ["/dashboard"], apis: ["GET /api/dashboard", "GET /api/dashboard/response-counts", "GET /api/flowchart/review-stats", "GET /api/chat-messages/counts"], priority: "critical", testPatterns: ["src/app/api/dashboard/route.test.ts", "src/app/api/dashboard/response-counts/route.test.ts", "src/app/api/flowchart/review-stats/route.test.ts", "src/app/api/chat-messages/counts/route.test.ts", "e2e/smoke/dashboard.spec.ts"] },
  { id: "UC-ANALYTICS-02", domain: "analytics", persona: "analista", journey: "Cross-reference IA", screens: ["/dashboard"], apis: ["POST /api/cross-reference"], priority: "medium", testPatterns: ["src/app/api/cross-reference/route.test.ts"] },
  { id: "UC-ANALYTICS-03", domain: "analytics", persona: "analista", journey: "Relatório executivo IA", screens: ["/report"], apis: ["POST /api/executive-report"], priority: "medium", testPatterns: ["src/app/api/executive-report/route.test.ts"] },
  { id: "UC-ANALYTICS-04", domain: "analytics", persona: "analista", journey: "Inteligência por área", screens: ["/areas/[id]"], apis: ["POST /api/area-intelligence"], priority: "medium", testPatterns: ["src/app/api/area-intelligence/route.test.ts"] },
  { id: "UC-ANALYTICS-05", domain: "analytics", persona: "analista", journey: "Snapshot /report", screens: ["/report"], apis: ["GET /api/dashboard"], priority: "medium", testPatterns: ["src/app/api/dashboard/route.test.ts"] },

  // Pipeline
  { id: "UC-PIPE-01", domain: "pipeline", persona: "analista", journey: "Kanban drag stage", screens: ["/pipeline"], apis: ["PATCH /api/processes/{id}/stage"], priority: "critical", testPatterns: ["src/app/api/processes/[id]/stage/route.test.ts"] },
  { id: "UC-PIPE-02", domain: "pipeline", persona: "analista", journey: "Histórico transições", screens: ["/processes/[id]"], apis: ["GET /api/processes/{id}/stage"], priority: "medium", testPatterns: ["src/app/api/processes/[id]/stage/route.test.ts"] },

  // Compare / Simulator
  { id: "UC-COMP-01", domain: "comparison", persona: "analista", journey: "Comparar processos", screens: ["/compare"], apis: ["GET /api/processes"], priority: "medium", testPatterns: ["src/app/api/processes/route.test.ts"] },
  { id: "UC-COMP-02", domain: "comparison", persona: "analista", journey: "Simulador ROI", screens: ["/simulator"], apis: ["GET /api/processes"], priority: "medium", testPatterns: ["src/lib/scoring-engine.test.ts"] },

  // Admin / Legacy
  { id: "UC-ADMIN-01", domain: "admin", persona: "admin", journey: "Config ROI localStorage", screens: ["/settings"], apis: [], priority: "low", testPatterns: [] },
  { id: "UC-LEGACY-01", domain: "legacy", persona: "analista", journey: "Redirects legados", screens: ["/import", "/discovery/new"], apis: [], priority: "low", testPatterns: [] },
];

export function getCriticalUseCases(): UseCase[] {
  return USE_CASES.filter((uc) => uc.priority === "critical");
}

export function getUseCaseById(id: string): UseCase | undefined {
  return USE_CASES.find((uc) => uc.id === id);
}
