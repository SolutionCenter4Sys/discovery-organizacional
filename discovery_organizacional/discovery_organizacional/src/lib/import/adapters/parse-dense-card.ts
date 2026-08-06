import * as cheerio from "cheerio";

export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface ParsedCardSections {
  responsavel?: string;
  systems?: string[];
  raw?: string;
}

/**
 * Detecta o padrão "card denso" usado pelo cliente no Miro:
 *
 * <strong>RESPONSÁVEL:</strong> João Silva<br/>
 * <strong>SISTEMAS RELACIONADAS:</strong> SAP, Salesforce<br/>
 */
export function parseDenseCard(html: string | undefined): ParsedCardSections {
  if (!html) return {};
  const $ = cheerio.load(`<div>${html}</div>`);
  const text = $("div").text();
  const result: ParsedCardSections = { raw: html };

  const respMatch = text.match(
    /respons[áa]vel\s*[:\-]\s*([^\n;]+?)(?=(sistemas|relacionad|entreg[áa]veis|obs|$))/i
  );
  if (respMatch?.[1]) result.responsavel = respMatch[1].trim();

  const sistemasMatch = text.match(
    /(?:sistemas?\s+(?:relacionad[oa]s?|relacionad[ae])|sistemas?)\s*[:\-]\s*([^\n;]+?)(?=(entreg[áa]veis|obs|respons[áa]vel|$))/i
  );
  if (sistemasMatch?.[1]) {
    result.systems = sistemasMatch[1]
      .split(/,|;|\s+e\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  return result;
}
