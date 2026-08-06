# UI — Chat Discovery

**Última revisão:** 2026-06-22  
**Fontes:** `src/components/chat/*`, `src/components/processes/document-uploader.tsx`

---

### ChatContainer (`chat-container.tsx`)

| Campo | Detalhe |
|-------|---------|
| Objetivo | Wizard multi-step Quick Scan / Deep Discovery / Re-Discovery |
| Fluxo | Perguntas → `upsertResponse` → scoring client → `upsertScore` |
| Chat IA | `POST /api/chat` streaming + `saveChatMessage` |
| Documentos | Upload → `/api/document-analysis` com `process_id` |
| Conclusão | Overlay + redirect |

Modos via prop/`?mode=` — prompts em `quick-scan-prompt.ts`, `rediscovery-prompt.ts`.

### DocumentUploader

Upload na aba Documentos do hub processo — mesma rota `document-analysis`.

Ver [../api/chat-discovery.md](../api/chat-discovery.md), [../lib/scoring-and-completeness.md](../lib/scoring-and-completeness.md).
