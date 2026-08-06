---
phase: 27
slug: biblioteca-persistente-de-documentos
status: draft
shadcn_initialized: true
preset: base-nova / neutral / cssVariables (components.json)
created: 2026-06-30
---

# Phase 27 — UI Design Contract

> Contrato visual e de interação para a Biblioteca Persistente de Documentos na aba Fontes (`step: docs`). Gerado por gsd-ui-researcher.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | shadcn (base-nova) |
| Preset | `style: base-nova`, `baseColor: neutral`, `cssVariables: true`, `iconLibrary: lucide` |
| Component library | @base-ui/react (via shadcn 4) |
| Icon library | lucide-react |
| Font | Geist Sans (`--font-geist-sans` → `font-sans`) |

**Fonte de verdade de tokens:** `src/app/globals.css` (namespace `foursys-*` + semânticos shadcn).

---

## Spacing Scale

| Token | Value | Usage nesta fase |
|-------|-------|------------------|
| xs | 4px | Gap ícone↔texto em badges e botões `icon-sm` |
| sm | 8px | Gap entre linhas da tabela; `gap-2` em células |
| md | 16px | Padding padrão de cards (`p-4`); `space-y-4` entre seções da aba |
| lg | 24px | Padding do card de completude (`p-6` quando expandido) |
| xl | 32px | — |
| 2xl | 48px | — |
| 3xl | 64px | — |

**Exceptions:** Botões de download `size="icon-sm"` — touch target mínimo 32×32px (padrão existente do Button).

---

## Typography

| Role | Size | Weight | Line Height | Classes Tailwind |
|------|------|--------|-------------|------------------|
| Body | 14px | 400 | 1.5 | `text-sm` |
| Label | 12px | 600 | 1.4 | `text-xs font-medium` ou `text-[10px] font-medium uppercase tracking-wider` para rótulos de seção |
| Heading | 16px | 600 | 1.2 | `text-base font-semibold` (título da biblioteca) |
| Display | — | — | — | Não usado nesta fase |

**Padrão de seção** (reutilizar de `document-uploader.tsx`):

```tsx
<p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
  Biblioteca de documentos
</p>
```

---

## Color

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `#171B33` (`--c-bg`) | Fundo da página / body |
| Secondary (30%) | `#1F2547` (`--c-surface`) | Cards, linhas da tabela, intro banner `bg-foursys-surface/40` |
| Accent (10%) | `#FF6A1F` (`--c-accent`) | **Somente** CTAs primários de fluxo (ex.: "Avançar para Quick Scan") — **não** em download nem badges |
| Destructive | `#F87171` (`--c-danger`) | Erros de download / falha de extração |

**Accent reservado para:** botão primário de navegação entre steps; **não** usar em ícones de download, badges "Já analisado", barra de completude.

**Cores semânticas da fase:**

| Estado | Token | Uso |
|--------|-------|-----|
| Analisado | `foursys-success` `#4ADE80` | Badge "Já analisado", ícone CheckCircle2 |
| Pendente análise | `secondary` / `muted-foreground` | Badge "Aguardando análise" |
| Info / origem documento | `foursys-info` `#60A5FA` | Ícone FileText de origem em respostas |
| Completude alta | `foursys-success` | Barra ≥ 80% |
| Completude média | `foursys-warning` | Barra 40–79% |
| Completude baixa | `foursys-accent` | Barra 1–39% |
| Completude zero | `foursys-danger` | Barra 0% |

**Bordas:** `border-white/10` em cards e tabela; hover de linha `hover:bg-muted/20` (padrão `process-table.tsx`).

---

## Copywriting Contract

| Element | Copy |
|---------|------|
| Primary CTA (aba Fontes) | **Avançar para Quick Scan** (existente — manter) |
| Secondary CTA (uploader) | **Analisar N documento(s) com IA** (existente em `DocumentUploader`) |
| Download action | `title`/`aria-label`: **Baixar arquivo original** |
| Empty state heading | **Nenhum documento na biblioteca** |
| Empty state body | Envie fluxogramas, SOPs ou manuais abaixo. A IA extrairá respostas automaticamente. |
| Error state (listagem) | Não foi possível carregar a biblioteca. Tente atualizar a página. |
| Error state (download) | Download indisponível. O arquivo pode não ter sido armazenado ainda. |
| Destructive confirmation | Nenhuma ação destrutiva nesta fase |

**Labels de badge:**

| Condição | Copy |
|----------|------|
| `has_extracted_text === true` | **Já analisado** |
| `has_extracted_text === false` | **Aguardando análise** |
| Sem `file_key` (download) | Tooltip no botão: **Arquivo não disponível para download** |

**Score de completude (Q11–Q20):**

- Título: **Perguntas operacionais (Q11–Q20)**
- Corpo: **`{answered}/10 perguntas operacionais respondidas via documentos`**
- Subtexto quando `< 10`: **`{pending} ainda dependem de entrevista ou outra fonte`**

**Origem em respostas:**

- Tooltip (quando `observations` contém `[Via documento:`): texto integral de `observations`
- `aria-label` do ícone: **Resposta originada de documento**

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | Badge, Button, Card, Progress | not required |
| Third-party | none | — |

---

## Escopo de Telas

### Aba Fontes (`activeStep === "docs"` em `/processes/[id]`)

**Renomear label do stepper:** `Documentos` → **`Fontes`** (ROADMAP success criteria). Manter `id: "docs"` internamente.

**Layout vertical (top → bottom):**

```
┌─ Intro banner (existente, manter) ─────────────────────────┐
├─ DocumentCompletenessCard (novo) ───────────────────────────┤
├─ DocumentLibrary table (novo) ──────────────────────────────┤
├─ DocumentUploader (existente, manter abaixo) ─────────────┤
└─ Footer CTA "Avançar para Quick Scan" (existente) ────────┘
```

`space-y-4` entre blocos (igual step atual).

---

## Componente: `DocumentLibrary`

**Arquivo:** `src/components/processes/document-library.tsx`  
**Props:** `{ processId: string; onLibraryChange?: () => void }`

### Tabela

Reutilizar padrão HTML de `process-table.tsx` — **não** introduzir DataTable novo.

| Coluna | Conteúdo | Alinhamento |
|--------|----------|-------------|
| Nome | `file_name` truncado + ícone mime | left |
| Tipo | Label curto derivado de `mime_type` (PDF, DOCX, TXT, Imagem, VTT) | left |
| Enviado em | `uploaded_at` formatado `dd/MM/yyyy HH:mm` (pt-BR) | left |
| Tamanho | `file_size` humanizado (KB/MB) | left |
| Status | Badge | center |
| Ações | Botão download | right |

**Container:**

```tsx
<Card>
  <CardContent className="p-0">
    <div className="overflow-x-auto">
      <table className="w-full text-sm">…</table>
    </div>
  </CardContent>
</Card>
```

**Cabeçalho da seção** (acima do Card, fora dele):

```tsx
<p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
  Biblioteca de documentos
</p>
```

### Ícones MIME (lucide)

| MIME / extensão | Ícone | Cor |
|-----------------|-------|-----|
| `application/pdf` | `FileText` | `text-muted-foreground` |
| `application/vnd.openxmlformats-officedocument.wordprocessingml.document` | `FileText` | `text-foursys-info` |
| `text/plain`, `text/vtt` | `FileType` | `text-muted-foreground` |
| `image/*` | `Image` | `text-muted-foreground` |
| default | `File` | `text-muted-foreground` |

Tamanho: `h-4 w-4 shrink-0`.

### Badge de status

| Estado | Variant | Ícone prefix |
|--------|---------|--------------|
| Analisado | `success` | `CheckCircle2` `h-3 w-3` |
| Pendente | `secondary` | nenhum |

Classes: `text-xs` (igual `document-uploader.tsx` linha 330).

### Botão download

```tsx
<Button
  variant="ghost"
  size="icon-sm"
  disabled={!doc.file_key}
  aria-label="Baixar arquivo original"
  title={!doc.file_key ? "Arquivo não disponível para download" : "Baixar arquivo original"}
>
  <Download className="h-3.5 w-3.5" />
</Button>
```

**Interação:**

1. `GET /api/processes/[id]/documents/[doc_id]/file` → `{ url, expiresAt }`
2. `window.open(url, "_blank", "noopener,noreferrer")`
3. Loading: substituir ícone por `Loader2` `animate-spin` no botão da linha; `disabled` durante fetch
4. Erro: `toast.error` via sonner com copy do contrato

**Estados da tabela:**

| Estado | UI |
|--------|-----|
| Loading | Skeleton ou `Loader2` centralizado `h-32` (padrão `process-responses.tsx`) |
| Empty | Card com copy do empty state — **não** renderizar `<table>` |
| Populated | Tabela com hover de linha |
| Error | Banner `border-foursys-danger/30 bg-foursys-danger/10` + texto de erro |

### Ordenação

Default: `uploaded_at` descendente (mais recente primeiro). Sem UI de sort nesta fase.

---

## Componente: `DocumentCompletenessCard`

**Arquivo:** `src/components/processes/document-completeness-card.tsx`  
**Props:** `{ responses: QuestionResponse[] }` ou `{ processId: string }` (fetch interno)

### Lógica

- Escopo: perguntas **Q11–Q20** inclusive (`QUESTIONS.filter(q => q.number >= 11 && q.number <= 20)`)
- **Respondida:** `answer` não vazio
- **Via documento:** `observations` contém substring `[Via documento:`
- Métricas:
  - `answeredTotal`: Q11–Q20 com resposta
  - `answeredViaDoc`: subset com marcador de documento
  - `pending`: `10 - answeredTotal`

### Visual

Card com borda semântica (reutilizar padrão de sucesso em `document-uploader.tsx` linhas 338–352):

```tsx
<div className="rounded-lg border border-foursys-success/30 bg-foursys-success/10 p-4">
```

Quando `answeredTotal === 0`, usar neutro:

```tsx
<div className="rounded-lg border border-white/10 bg-foursys-surface/40 p-4">
```

**Barra de progresso** (reutilizar padrão `process-table.tsx` + `ai-assistant-panel.tsx`):

- Track: `h-1.5 rounded-full bg-muted overflow-hidden` (ou `bg-white/5`)
- Fill: cor por faixa (`getCompletenessColor` de `process-table.tsx` adaptado para Q11–Q20)
- Largura: `(answeredTotal / 10) * 100%`

**Texto principal:** `text-sm font-medium text-foursys-success` (ou `text-foursys-text` quando 0)

**Subtexto:** `text-xs text-foursys-text-muted mt-1`

**Legenda opcional (quando `answeredViaDoc < answeredTotal`):**

```tsx
<span className="text-xs text-foursys-text-dim">
  {answeredViaDoc} via documento · {answeredTotal - answeredViaDoc} de outras fontes
</span>
```

Não exibir card de completude durante loading da biblioteca — skeleton inline aceitável.

---

## Componente: `ResponseOriginIndicator`

**Arquivo:** `src/components/processes/response-origin-indicator.tsx`  
**Integração:** `process-responses.tsx` (aba Resultados / respostas) + qualquer lista de respostas no processo

### Detecção

```ts
const DOC_MARKER = "[Via documento:";
const isFromDocument = (observations?: string | null) =>
  Boolean(observations?.includes(DOC_MARKER));
```

Extrair nome do arquivo para label curto:

```ts
// observations: "[Via documento: manual.pdf] Confiança: alta"
const match = observations?.match(/\[Via documento:\s*([^\]]+)\]/);
const fileName = match?.[1]?.trim();
```

### Visual

Ícone-only ao lado do título da pergunta (não substituir bloco `Obs:` existente — **adicionar** indicador compacto):

```tsx
<span
  title={observations ?? undefined}
  aria-label="Resposta originada de documento"
  className="inline-flex items-center text-foursys-info"
>
  <FileText className="h-3.5 w-3.5" />
</span>
```

Posição: na `flex` do header da resposta, entre label da pergunta e badge de score — `gap-1.5`.

**Não** criar novo `SourceAttribution` enum — marcador de string em `observations` é a fonte de verdade (CONTEXT.md).

Tooltip: atributo HTML `title` (projeto não tem `Tooltip` shadcn instalado; seguir padrão `SourceBadge`).

Quando `fileName` disponível, tooltip preferencial: **`Via documento: {fileName}`** + restante de `observations` se houver.

---

## API Client (browser)

Adicionar em `supabase-queries.ts`:

| Função | Endpoint |
|--------|----------|
| `getProcessDocuments(processId)` | `GET /api/processes/[id]/documents` |
| `getDocumentDownloadUrl(processId, docId)` | `GET /api/processes/[id]/documents/[doc_id]/file` |

Tipos:

```ts
interface ProcessDocumentListItem {
  id: string;
  file_name: string;
  uploaded_at: string;
  mime_type: string;
  file_size: number;
  has_extracted_text: boolean;
  file_key: string | null;
}
```

---

## Integração na página

**Arquivo:** `src/app/processes/[id]/page.tsx`

1. Renomear step label `Documentos` → `Fontes`
2. No bloco `activeStep === "docs"`:
   - Inserir `<DocumentCompletenessCard processId={id} />` após intro banner
   - Inserir `<DocumentLibrary processId={id} onLibraryChange={loadData} />` antes de `<DocumentUploader />`
3. Passar `loadData` como callback para refresh após upload/análise

**Intro banner** — atualizar copy para mencionar biblioteca:

- Linha 1: **Veja os documentos já enviados, baixe os originais e acompanhe o que a IA já extraiu.**
- Linha 2 (muted): manter orientação de pular para Quick Scan se não houver documentos.

---

## Acessibilidade

| Elemento | Requisito |
|----------|-----------|
| Tabela | `<th scope="col">` em todos os cabeçalhos |
| Download | `aria-label` descritivo; `disabled` + `aria-disabled` quando sem `file_key` |
| Badge status | Texto visível (não só cor) |
| Origem resposta | `aria-label` no ícone; tooltip via `title` |
| Loading | `aria-busy="true"` no container da biblioteca |

---

## Fora de Escopo (Phase 27)

- Botão "Re-analisar" por documento → Phase 30
- Botão "Gerar fluxograma" na Fontes → Phase 29
- Upload multi-doc em `/processes/new` → Phase 28
- Indicador Q1–Q10 pendentes pós-criação → Phase 30

---

## Checker Sign-Off

- [ ] Dimension 1 Copywriting: PASS
- [ ] Dimension 2 Visuals: PASS
- [ ] Dimension 3 Color: PASS
- [ ] Dimension 4 Typography: PASS
- [ ] Dimension 5 Spacing: PASS
- [ ] Dimension 6 Registry Safety: PASS

**Approval:** pending
