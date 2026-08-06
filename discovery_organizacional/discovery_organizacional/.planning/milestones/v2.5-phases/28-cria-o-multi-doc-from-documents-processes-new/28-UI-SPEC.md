# Phase 28 UI-SPEC — Modo doc em `/processes/new`

**Phase:** 28 — Criação Multi-doc  
**Screen:** `src/app/processes/new/page.tsx`  
**Status:** Implemented

---

## Mode Card

| Property | Value |
|----------|-------|
| key | `doc` |
| title | Criar a partir de documentos |
| icon | `FileText` (distinto de `Upload` no import) |
| badge | Semântico |
| description | Envie SOPs, manuais ou transcrições — IA preenche Q11–Q20 |

Grid: `sm:grid-cols-2 lg:grid-cols-3` (5 modos).

---

## Form (mode === `doc`)

### Nome do processo
- Label: `Nome do processo (opcional)` quando `files.length > 0`
- Placeholder: "Será sugerido pela IA a partir dos documentos"
- Validação: obrigatório apenas se zero arquivos

### Multi-upload
- Zona drag-and-drop com `FileUp`
- `accept`: `.pdf,.docx,.txt,.vtt`
- `multiple` — lista removível com ícone `X`
- Hint: extração Q11–Q20 + nome sugerido se vazio

### Submit
- Label: `Criar com N documento(s)`
- Disabled: `files.length === 0` ou loading
- API: `POST /api/processes/from-documents?stream=1` FormData `files[]`, `name?`, `campaignId?`

---

## Progress Overlay

| Property | Value |
|----------|-------|
| Component | `ImportProgressOverlay` |
| Hook | `useImportProgressUi` |
| title | "Analisando documentos" |
| includePersist | true |
| Stream | `consumeImportNdjsonStream` |

---

## Success Navigation

`router.push(/processes/${id}?tab=docs)` — documentos já na aba Fontes.

---

## Distinction from other modes

| Mode | Purpose | Formats |
|------|---------|---------|
| import | Topologia fiel | PDF, PNG, SVG |
| doc | Semântico / discovery | PDF, DOCX, TXT, VTT |
| ai | Texto livre | description textarea |
