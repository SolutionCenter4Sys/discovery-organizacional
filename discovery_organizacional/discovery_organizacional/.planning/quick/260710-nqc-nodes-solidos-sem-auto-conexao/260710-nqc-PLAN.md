---
phase: 260710-nqc
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/app/globals.css
  - src/lib/flowchart/flow-node-tokens.test.ts
  - src/components/processes/flowchart/editor/canvas.tsx
autonomous: false
requirements:
  - QUICK-260710-nqc
user_setup: []

must_haves:
  truths:
    - "Nós do fluxograma (start/end/action/decision/subprocess/system/data/exception) têm fill opaco — não se vê o grid/canvas através do card"
    - "Arrastar um nó perto de outro NÃO cria edge automaticamente"
    - "Conectar via handles (arrastar de handle a handle) continua criando edges"
    - "Guias de alinhamento (helper lines / getSnapPosition) continuam ativos ao arrastar"
  artifacts:
    - path: "src/app/globals.css"
      provides: "tokens --flow-node-* fills opacos (hex ou rgba alpha 1)"
      contains: "--flow-node-action:"
    - path: "src/lib/flowchart/flow-node-tokens.test.ts"
      provides: "assert fills semânticos opacos"
      contains: "opaco"
    - path: "src/components/processes/flowchart/editor/canvas.tsx"
      provides: "proximity auto-edge desligado no drag; handles intactos"
      contains: "onConnect"
  key_links:
    - from: "src/app/globals.css"
      to: "node-frame.tsx via NODE_PALETTE colorVar"
      via: "var(--flow-node-*)"
      pattern: "background: palette.colorVar"
    - from: "canvas.tsx handleNodeDragStop"
      to: "useProximityConnect"
      via: "não chama onNodeDragStop de proximity (ou enabled:false)"
      pattern: "proximity\\.onNodeDrag"
---

<objective>
Tornar os cards do editor de fluxograma visualmente sólidos (fills opacos) e desativar a auto-conexão por proximidade ao arrastar nós, mantendo conexões manuais por handles e o snap de alinhamento.

Purpose: Transparência atual (rgba alpha ~0.14–0.16) deixa o grid visível através dos nós; proximity connect cria edges indesejadas ao aproximar cards.
Output: Tokens CSS opacos + canvas sem criação automática de edges por proximidade no drag.
</objective>

<execution_context>
@$HOME/.cursor/get-shit-done/workflows/execute-plan.md
@$HOME/.cursor/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@src/app/globals.css
@src/components/processes/flowchart/editor/canvas.tsx
@src/hooks/use-proximity-connect.ts
@src/lib/flowchart/flow-node-tokens.test.ts
@src/lib/flowchart/node-palette.ts
@src/components/processes/flowchart/editor/node-types/node-frame.tsx
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Fills --flow-node-* opacos em globals.css</name>
  <files>src/app/globals.css, src/lib/flowchart/flow-node-tokens.test.ts</files>
  <read_first>
    - src/app/globals.css (bloco ~62–79: --flow-node-* e --flow-subflow-bg)
    - src/lib/flowchart/flow-node-tokens.test.ts
    - src/lib/flowchart/node-palette.ts (colorVar / borderVar — não alterar nomes das vars)
  </read_first>
  <behavior>
    - Cada fill semântico (start, end, action, decision, subprocess, system, data, exception) é opaco: hex `#RRGGBB` OU `rgb(...)` / `rgba(..., 1)` — alpha efetivo = 1
    - Borders `--flow-node-*-border` permanecem inalteradas
    - Teste falha se qualquer fill semântico tiver alpha &lt; 1 (ou rgba com a &lt; 1)
  </behavior>
  <action>
    1. Em `src/app/globals.css`, substituir os fills `--flow-node-start|end|action|decision|subprocess|system|data|exception` (hoje `rgba(..., 0.14–0.16)`) por cores **sólidas** que preservem a identidade de matiz de cada tipo sobre o canvas escuro (`--flow-canvas-bg: #141824`). Preferência: hex opaco obtido misturando a cor do border com o fundo do canvas (aprox. o tint atual, mas sem transparência), ou um solid tint escuro da mesma família — NÃO usar a cor do border em 100% de saturação como fill (ficaria neon demais). Manter `--flow-node-*-border` como estão.

    2. Atualizar `--flow-subflow-bg` para o mesmo solid de `--flow-node-subprocess` (hoje espelha o alpha 0.16).

    3. Discretion: deixar `--flow-node-lane` semi-transparente (é container de swimlane, não card de processo). Não tocar `--flow-diff-*`, edges, nem tokens shadcn.

    4. Em `flow-node-tokens.test.ts`: além do assert de “tint saturado”, adicionar assert de opacidade para os fills semânticos (start/end + SEMANTIC_FILL_TYPES): se valor for `rgba`, `a === 1`; se for `#RRGGBB` / `rgb(...)`, passa. Atualizar o nome/descrição do teste existente se necessário para refletir “opaco”, sem remover a cobertura de tokens presentes + NODE_PALETTE.
  </action>
  <verify>
    <automated>npm test -- src/lib/flowchart/flow-node-tokens.test.ts</automated>
  </verify>
  <done>
    Fills semânticos opacos em globals.css; borders intactas; teste de tokens passa exigindo alpha efetivo 1; lane pode permanecer translúcida.
  </done>
</task>

<task type="auto" tdd="false">
  <name>Task 2: Desligar auto-conexão por proximidade no canvas</name>
  <files>src/components/processes/flowchart/editor/canvas.tsx</files>
  <read_first>
    - src/components/processes/flowchart/editor/canvas.tsx (useProximityConnect ~636–642; handleConnectEnd ~655–664; handleNodeDrag ~1258–1274; handleNodeDragStop ~1276–1298; ProximityConnectPreview ~1797–1802)
    - src/hooks/use-proximity-connect.ts (enabled, onNodeDrag, onNodeDragStop, onConnectEnd)
    - src/lib/flowchart/helper-lines.ts (getSnapPosition — NÃO remover)
  </read_first>
  <action>
    Desativar criação automática de edges por proximidade ao arrastar nós. Manter `onConnect` do React Flow (handles), `ConnectionMode.Loose`, `connectOnClick={false}`, e todo o bloco de helper lines / `getSnapPosition` / `applySnapFromLines`.

    Abordagem preferida (mínima e reversível):
    1. Passar `enabled: false` em `useProximityConnect({ ... })` (hoje `enabled: layoutMode === "flow"`).
    2. Em `handleConnectEnd`, manter `unpinNode()`; **não** chamar `proximity.onConnectEnd` (esse path também cria edge por proximidade ao soltar um fio incompleto).
    3. Remover o JSX de `<ProximityConnectPreview ... />` (preview morto com enabled false).
    4. Remover imports/usos órfãos de `ProximityConnectPreview` se deixarem de ser referenciados.

    NÃO deletar `src/hooks/use-proximity-connect.ts` nem `src/lib/flowchart/proximity-connect.ts` nesta quick (código pode permanecer; só desligar no canvas).
    NÃO remover chamadas a `computeHelperLines` / `getSnapPosition` / `HelperLinesOverlay`.
    NÃO alterar `onConnect` / `onReconnect` / handles em `node-frame.tsx`.
  </action>
  <verify>
    <automated>rg -n "enabled:\s*false" src/components/processes/flowchart/editor/canvas.tsx &amp;&amp; rg -n "ProximityConnectPreview" src/components/processes/flowchart/editor/canvas.tsx; test "$(rg -c "ProximityConnectPreview" src/components/processes/flowchart/editor/canvas.tsx || true)" = "0" &amp;&amp; rg -n "getSnapPosition|computeHelperLines|HelperLinesOverlay" src/components/processes/flowchart/editor/canvas.tsx &amp;&amp; rg -n "proximity\.onConnectEnd" src/components/processes/flowchart/editor/canvas.tsx; test "$(rg -c "proximity\.onConnectEnd" src/components/processes/flowchart/editor/canvas.tsx || true)" = "0"</automated>
  </verify>
  <done>
    Proximity desligado (`enabled: false`); sem ProximityConnectPreview; sem proximity.onConnectEnd; helper lines/snap intactos; onConnect por handle intacto.
  </done>
</task>

<task type="checkpoint:human-verify" gate="blocking">
  <name>Task 3: UAT visual — opacidade e drag sem auto-edge</name>
  <files>src/app/globals.css, src/components/processes/flowchart/editor/canvas.tsx</files>
  <what-built>
    Fills de nós opacos + proximity auto-connect desligado no editor.
  </what-built>
  <action>
    Pausar para UAT humano: validar opacidade dos cards e ausência de auto-edge ao arrastar; confirmar handles e helper lines. Não alterar código neste checkpoint.
  </action>
  <how-to-verify>
    1. Abrir um processo com fluxograma no editor.
    2. Confirmar que cards (ação, decisão, etc.) são sólidos — grid/canvas não aparece através do fill.
    3. Arrastar um nó até ficar bem perto de outro e soltar — **não** deve nascer uma edge nova.
    4. Arrastar de um handle até o handle de outro nó — a edge **deve** ser criada normalmente.
    5. Ao arrastar com alinhamento, as linhas-guia / snap de alinhamento ainda devem aparecer (Shift desliga snap, como antes).
  </how-to-verify>
  <verify>
    <automated>echo "checkpoint humano — sem comando automatizado"</automated>
  </verify>
  <done>
    Usuário confirma nós opacos, sem auto-conexão por proximidade, handles e snap OK.
  </done>
  <resume-signal>Type "approved" or describe issues</resume-signal>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| N/A | Só CSS de tokens + wiring de UI no editor client; sem API/auth/DB |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-nqc-01 | Tampering | globals.css flow-node fills | accept | Apenas aparência; sem mudança de dados persistidos |
| T-nqc-02 | Elevation of Privilege | canvas proximity disable | accept | Remove auto-edge; conexões manuais inalteradas |
| T-nqc-SC | Tampering | npm installs | accept | Nenhum pacote novo nesta quick task |
</threat_model>

<verification>
- `npm test -- src/lib/flowchart/flow-node-tokens.test.ts` passa com assert de fill opaco
- `rg` confirma `enabled: false`, ausência de ProximityConnectPreview e de proximity.onConnectEnd, presença de helper lines
- Checkpoint humano: nós sólidos + drag sem auto-edge + handles OK
</verification>

<success_criteria>
- Nodes semânticos opacos no canvas
- Sem auto-conexão por proximidade ao arrastar
- Conexão manual por handles funciona
- Alinhamento/snap preservado
</success_criteria>

<output>
Criar `.planning/quick/260710-nqc-nodes-solidos-sem-auto-conexao/260710-nqc-SUMMARY.md` ao concluir
</output>
