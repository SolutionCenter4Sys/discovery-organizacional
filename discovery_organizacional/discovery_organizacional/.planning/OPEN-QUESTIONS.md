# v2.9 — Perguntas Abertas (responder ao voltar)

**Criado:** 2026-07-08  
**Contexto:** Planejamento autonomous; execução de fases **pausada** até estas decisões.  
**Como responder:** marque a opção escolhida (ou escreva uma alternativa) e rode `/gsd-autonomous` ou `/gsd-discuss-phase 43`.

---

## A. Modelo de tempo e esforço

### Q1 — Como somar o tempo do processo?
- [ ] **A)** Soma de **todas** as ações com duração (esforço total mapeado)
- [ ] **B)** Soma do **caminho crítico** start→end (lead time de atravessar)
- [x] **C)** Mostrar **as duas** métricas no UI (esforço + lead time)
- [ ] Outra: ___

> Default provisório na research: C (dual), com lead time como métrica principal no RESUMO.

### Q2 — Unidade de tempo no nó?
- [x] Sempre **minutos** (number); UI formata “1h 30m”
- [ ] Permitir escolher min/hora no input
- [ ] Outra: ___

### Q3 — Decisões (losango) podem ter duração?
- [ ] Não — só `action`
- [x] Sim, opcional (ex.: tempo de espera/aprovação)
- [ ] Outra: ___

### Q4 — Relação com FTE/PA da entrevista?
- [x] **Desacoplado** (recomendado): grafo = métricas operacionais; `scores` = entrevista
- [ ] Botão “Sugerir volumetria a partir do grafo” (não sobrescreve sozinho)
- [ ] Recalcular FTE automaticamente a partir do Σ do grafo
- [ ] Outra: ___

---

## B. Responsável e sistemas

### Q5 — Responsável por etapa vs swimlane?
- [x] Convivem: lane = **área**; tag = **pessoa/papel**
- [ ] Tag substitui a necessidade de lanes no dia a dia
- [ ] Só texto livre (sem catálogo nesta release)
- [ ] Outra: ___

### Q6 — Catálogo: IDs ou strings?
- [x] Typeahead no catálogo gravando `responsible_id` / `system_ids` + label display
- [ ] Continuar só strings (`responsavel`, `systems[]`) nesta release
- [ ] Hybrid: catálogo se existir, senão free-text
- [ ] Outra: ___

### Q7 — Múltiplos responsáveis por ação?
- [ ] Um primary apenas (table stake)
- [x] Múltiplos
- [ ] Outra: ___

---

## C. Subprocesso / grupo de automação

### Q8 — Semântica do Subprocesso em v2.9?
- [x] **Group box de automação** no mesmo canvas (métricas Σ filhos + PA sugerido) — recomendado
- [ ] Só visual/organização (como hoje), métricas depois
- [x] “Linked process” (abre outro processo) além do grupo — escopo maior
- [ ] Outra: ___

### Q9 — Como nasce o PA sugerido do bloco?
- [x] Heurística (cobertura de tempo + sistemas) — analista **Aceita**
- [ ] Score manual 1–5 pelo analista
- [ ] Recorte das respostas da entrevista aplicadas ao bloco
- [ ] Só copy/CTA sem número de PA
- [ ] Outra: ___

### Q10 — “% de automação parcial” significa o quê?
- [x] % das **ações** do processo que estão no bloco
- [ ] % do **tempo** (Σ bloco / Σ processo)
- [ ] Campo manual editável
- [ ] Não mostrar % — só PA + Σ tempo
- [ ] Outra: ___

---

## D. Edges animadas

### Q11 — Quando animar a edge?
- [ ] Só quando analista preenche **frequência de transferência**
- [ ] Toggle global “Visão de dados”
- [ ] Todas as edges entre ações automaticamente
- [x] Outra: Quando analista preenche a frequencia de transferencia, porem com um toggle global e por ação para ativar/desativar conforme preferencia.

### Q12 — Formato de frequência na edge?
- [ ] Enum simples: Alta / Média / Baixa
- [ ] Percentual dos casos (0–100%)
- [x] Volume: N por hora/dia/semana
- [ ] Combinar percent + rate (schema research)
- [ ] Outra: ___

---

## E. Jornada Discovery / Stepper

### Q13 — Nome do step unificado (hoje Quick Scan + Deep Discovery)?
- [x] **Avaliação**
- [ ] **Discovery**
- [ ] Manter marca **Quick Scan** (e eliminar Deep)
- [ ] Outra: ___

### Q14 — O que fazer com Deep Discovery?
- [x] Remover do stepper; um único CTA de entrevista
- [ ] Virar modo “Aprofundar” (perguntas opcionais) dentro do mesmo step
- [ ] Manter deep-link `?tab=deep` como alias legacy
- [ ] Outra: As perguntas continuam existindo normalmente, porem apenas sem esse nome.

> Nota técnica: no código **não existe “Deep Scan”** — só Quick Scan + Deep Discovery. E hoje os dois modes do chat abrem o **mesmo** wizard.

### Q15 — Step “Potencial de Automação”?
- [x] Novo step no stepper reusando `ProcessSummary` + ROI (recomendado)
- [ ] Só renomear a tab Resumo / deep-link, sem step novo
- [ ] Step mostra RESUMO **e** lista de blocos de automação do canvas
- [ ] Outra: ___

### Q16 — Ordem do stepper desejada?
- [ ] Fontes → Avaliação → Potencial de Automação → Fluxo
- [x] Fontes → Fluxo → Avaliação → Potencial
- [ ] Fluxo first (mapeamento) → Fontes → Avaliação → Potencial
- [ ] Outra: ___

> Produto atual defaulta em Fluxo/Resultados; o pedido de “acrescentar Potencial” sugere elevá-lo no stepper.

---

## F. Escopo e prioridade

### Q17 — Escopo mínimo MVP vs full v2.9?
- [x] **Full** das 5 fases (schema → painel → grupo → edges → jornada)
- [ ] **MVP wave 1:** schema + painel tempo/tags + merge stepper + step PA; edges e PA de bloco na wave 2
- [ ] Priorizar diferenciador (group box) antes de polish de edges
- [ ] Outra: ___

### Q18 — SLA separado de duração?
- [ ] Só duração estimada nesta release
- [x] Duração + SLA (meta) no mesmo painel
- [ ] SLA só no comentário tipado (já existe) — sem campo novo
- [ ] Outra: ___

---

## Respostas rápidas (cole aqui ao voltar)

```text
Q1:
Q2:
Q3:
Q4:
Q5:
Q6:
Q7:
Q8:
Q9:
Q10:
Q11:
Q12:
Q13:
Q14:
Q15:
Q16:
Q17:
Q18:
```

---

*Após responder: `/gsd-autonomous` (continua da fase 43) ou `/gsd-discuss-phase 43` para gravar CONTEXT com as decisões.*
