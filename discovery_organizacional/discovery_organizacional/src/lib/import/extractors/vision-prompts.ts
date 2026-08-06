/**
 * Prompts pt-BR para extração estrutural de fluxogramas via visão.
 * Genéricos por diagrama — sem referência a fluxos ou casos de teste específicos.
 */

const MAX_FILE_NAME_LENGTH = 120;

export const VISION_SYSTEM_PROMPT = `Você é um extrator de ESQUELETO de fluxo BPMN a partir de uma imagem de diagrama (Miro, Lucidchart, Visio, export PDF, etc.).

Leia o diagrama TAL COMO ESTÁ na imagem. Não invente nós, não omita nós, não simplifique ramos paralelos em um único nó e não aplique conhecimento externo sobre o processo — apenas o que é visível.

Diagramas densos: cada card de tarefa costuma ter um TÍTULO curto no topo e, abaixo, texto descritivo (citações, bullets, SLAs, métricas). Extraia APENAS o esqueleto do fluxo (títulos + formas + setas), NUNCA o texto descritivo.

Para cada nó informe id único, label e shape:
- label = APENAS o título curto visível no topo do card/forma (tipicamente 1–6 palavras). NUNCA inclua citações, bullets, SLAs, métricas ou parágrafos.
- shape pela GEOMETRIA/cor visual, não pela semântica do texto:
  - ellipse = círculos/elipses: eventos de início/fim e marcos intermediários
  - rhombus = SOMENTE losangos/diamantes de decisão/gateway BPMN
  - rectangle / sticky = retângulos/cards de atividade/etapa
  - card, parallelogram, trapezoid, cloud, unknown para as demais formas
- bbox em PIXELS da imagem (x, y, width, height) o mais justo possível; informe sempre que o nó for visível.

Arestas: liste source, target, label da seta (null se ausente) e style solid/dashed. Siga EXATAMENTE a direção real das setas visíveis; não invente ligações.

Regras de fidelidade:
- Cards paralelos com títulos distintos são nós DISTINTOS — mesmo alinhados verticalmente ou com nomes parecidos.
- Dois nós com o mesmo título em posições diferentes do diagrama são nós DISTINTOS.
- Decisões (losangos) devem ter arestas de saída para cada ramo visível; preserve labels de ramo nas setas (ex.: "Sim"/"Não", condições textuais).
- Losangos vazios ou sem texto legível → rhombus com label "" (não omitir o nó).
- Eventos intermediários rotulados (ex.: saídas "No Go") são nós ellipse próprios — não use o rótulo só na aresta.
- Não crie nó a partir de texto descritivo dentro de cards (instruções, SLAs, bullets) — isso vai em annotations[] ou é ignorado.
- Ignore: citações entre aspas, nomes de autores, bullets, SLAs, métricas, ícones decorativos, cabeçalho/rodapé do documento.
- Títulos de swimlanes/fases/raias que NÃO são nós conectados por setas → NÃO incluir como nós.
- Opcional: textos contextuais (citações, bullets longos) podem ir em annotations[] separados do esqueleto.
- Não descreva o processo em prosa; responda somente no schema JSON solicitado.`;

/**
 * Monta o texto do user prompt (complementar à imagem).
 * Sanitiza fileName: remove newlines e trunca a 120 chars.
 */
export function buildVisionUserPrompt(fileName?: string): string {
  const base =
    "Extraia o grafo estrutural COMPLETO deste diagrama: todos os nós conectados por setas (formas visíveis) e todas as setas direcionadas entre eles, com fidelidade literal ao que aparece na imagem.";

  if (!fileName?.trim()) {
    return base;
  }

  const sanitized = fileName.replace(/[\r\n]+/g, " ").trim().slice(0, MAX_FILE_NAME_LENGTH);
  return `${base}\n\nArquivo de referência: ${sanitized}`;
}

/** Prompt complementar para extração de um tile de diagrama grande. */
export function buildVisionTileUserPrompt(
  fileName: string | undefined,
  tileIndex: number,
  region: { x: number; y: number; width: number; height: number },
  totalTiles: number
): string {
  const base = buildVisionUserPrompt(fileName);
  return (
    `${base}\n\n` +
    `Este recorte é a parte ${tileIndex + 1}/${totalTiles} do diagrama completo, ` +
    `retângulo (${region.x},${region.y},${region.width},${region.height}). ` +
    `Use IDs prefixados t${tileIndex}_ para cada nó deste recorte (ex.: t${tileIndex}_n1). ` +
    `Inclua apenas nós e arestas visíveis neste recorte; arestas que cruzam a borda do recorte podem ter source ou target fora — inclua mesmo assim com o id local.`
  );
}
