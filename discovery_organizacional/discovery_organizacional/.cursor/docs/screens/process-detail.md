# Tela: `/processes/[id]` — Hub do processo

**Última revisão:** 2026-07-08  
**Fonte:** `src/app/processes/[id]/page.tsx`

## Rota e arquivo

| Campo | Valor |
|-------|-------|
| Rota | `/processes/[id]` |
| Arquivo | `src/app/processes/[id]/page.tsx` |
| Auth | Protegida |
| Roles | `admin`, `analista`; `respondente` se owner |

## Objetivo de produto

Workspace central do processo: jornada discovery (documentos → entrevistas → resultados), fluxograma AS-IS editável, scores e avaliação para automação.

## Layout e navegação

- Breadcrumb: `Processos` → `Detalhe`
- Voltar contextual: `/areas/{campaign_id}` ou `/processes`
- **Stepper horizontal (v2.9):** Fontes → Fluxo → Avaliação → Potencial de Automação
- Header: ícone lápis abre diálogo para editar **nome** e **área** (`PATCH /api/processes/{id}` com `process_name`, `campaign_id`)
- Dentro de **Fluxo:** tabs Fluxograma (AS-IS) | Respostas

## Query params

| Param | Efeito |
|-------|--------|
| `?tab=docs\|fluxo\|avaliacao\|potencial` | Deep link no stepper (URL sincronizada ao clicar nos steps) |
| `?tab=quick\|deep` | Alias → Avaliação |
| `?tab=results` | Alias → Fluxo |
| `?import=miro` | Força step Fluxo + abre picker Miro no fluxograma |
| `?fitView=1` | FitView no canvas (via `ProcessFlowchart`) |

## Estado e efeitos

| Estado | Uso |
|--------|-----|
| `process`, `loading`, `progress`, `completeness` | Dados core |
| `activeStep`, `deepLinkTab`, `showAssessment` | Stepper UX |
| `stageHistory` | Badge de estágio no header |
| Prefill | `prefillLoading`, `prefillAnswers`, `confirmReprefill` |

| Efeito | Ação |
|--------|------|
| `loadData()` | `getProcess`, `getResponses`, `getChatMessages`, `getProcessStageHistory` |
| `runPrefill()` | `triggerAutomationPrefill(id)` |

## Dados (`supabase-queries`)

| Função | Quando |
|--------|--------|
| `getProcess(id)` | Load / refresh |
| `getResponses(id)` | Completude + progress |
| `getChatMessages(id)` | Progress chat |
| `getProcessStageHistory(id)` | Badge de estágio no header |
| `triggerAutomationPrefill(id)` | CTA automação pós-mapeamento |

## Matriz aba → componente → APIs

| Step / Tab | Componente | APIs principais |
|------------|------------|-----------------|
| Documentos | `DocumentUploader` | `POST /api/document-analysis` |
| Quick / Deep | Links + assessment | `/chat/{id}?mode=quick\|deep` |
| Resumo | `ProcessSummary`, `ProcessROIConfig` | GET process, responses |
| Fluxograma | `ProcessFlowchart` | `/api/processes/{id}/flowchart/*` |
| Respostas | `ProcessResponses` | responses upsert |
| Prefill | `AutomationPrefillPanel` | `POST .../automation-prefill` |

Ver [../components/flowchart-ui.md](../components/flowchart-ui.md) para fluxograma.

## Fluxos de usuário

1. **Discovery:** upload docs → Quick Scan → Deep Discovery (links `/chat/{id}`)
2. **Resultados:** navegar tabs; editar fluxograma sem depender de IA
3. **Avaliar automação:** se `process_stage >= mapped` → prefill IA de respostas
4. **Import Miro:** via `?import=miro` ou menu no fluxograma

## Lógica do stepper

- `isStepDone` / `isStepInProgress` derivam de `responseCount`, `chatMessageCount`, `process.status`
- `getConfidenceLabel`: Preliminar → Parcial → Final conforme scores e chat

## Edge cases

- Processo não encontrado → empty + voltar
- Re-prefill pede confirmação (`confirmReprefill`)
- Deep link `?tab=quick|deep` sem docs → banner orientando upload
- `import=miro` pula stepper para resultados
