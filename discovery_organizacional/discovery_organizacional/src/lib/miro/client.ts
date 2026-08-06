/**
 * Wrapper do `@mirohq/miro-api` para uso no Next (server-only).
 *
 * Encapsula:
 *  - Resolução do token vigente (via `getValidToken`)
 *  - Métodos high-level que o picker e o normalizer consomem
 */
import { getValidToken } from "./oauth";

export interface MiroBoardSummary {
  id: string;
  name: string;
  description?: string;
  modifiedAt?: string;
  viewLink?: string;
}

export interface MiroFrameSummary {
  id: string;
  title: string;
  type: "frame";
}

export interface MiroItemRaw {
  id: string;
  type: string;
  position?: { x: number; y: number };
  geometry?: { width?: number; height?: number };
  parent?: { id: string };
  data?: Record<string, unknown>;
  style?: Record<string, unknown>;
}

interface PaginatedResponse<T> {
  data: T[];
  cursor?: string;
}

export class MiroClient {
  constructor(private readonly accessToken: string) {}

  static async forUser(userId: string): Promise<MiroClient | null> {
    const token = await getValidToken(userId);
    if (!token) return null;
    return new MiroClient(token.access_token);
  }

  private async req<T>(path: string): Promise<T> {
    const res = await fetch(`https://api.miro.com${path}`, {
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Miro API ${res.status}: ${body}`);
    }
    return (await res.json()) as T;
  }

  async getBoard(boardId: string): Promise<MiroBoardSummary> {
    const b = await this.req<{
      id: string;
      name: string;
      description?: string;
      modifiedAt?: string;
      viewLink?: string;
    }>(`/v2/boards/${encodeURIComponent(boardId)}`);
    return {
      id: b.id,
      name: b.name,
      description: b.description,
      modifiedAt: b.modifiedAt,
      viewLink: b.viewLink,
    };
  }

  async listBoards(limit = 30): Promise<MiroBoardSummary[]> {
    const data = await this.req<{
      data: Array<{
        id: string;
        name: string;
        description?: string;
        modifiedAt?: string;
        viewLink?: string;
      }>;
    }>(`/v2/boards?limit=${limit}`);
    return data.data.map((b) => ({
      id: b.id,
      name: b.name,
      description: b.description,
      modifiedAt: b.modifiedAt,
      viewLink: b.viewLink,
    }));
  }

  async listFrames(boardId: string): Promise<MiroFrameSummary[]> {
    const data = await this.req<
      PaginatedResponse<{
        id: string;
        type: string;
        data?: { title?: string };
      }>
    >(`/v2/boards/${encodeURIComponent(boardId)}/items?type=frame&limit=50`);
    return data.data.map((f) => ({
      id: f.id,
      title: f.data?.title ?? "Frame sem título",
      type: "frame",
    }));
  }

  /**
   * Pega todos os items dentro de um frame. Paginação preguiçosa: enquanto
   * `cursor` voltar não-vazio, continua. Devolve a lista total.
   */
  async listItemsInFrame(
    boardId: string,
    frameId: string
  ): Promise<MiroItemRaw[]> {
    const all: MiroItemRaw[] = [];
    let cursor: string | undefined;
    do {
      const url = `/v2/boards/${encodeURIComponent(
        boardId
      )}/items?parent_item_id=${encodeURIComponent(frameId)}&limit=50${
        cursor ? `&cursor=${cursor}` : ""
      }`;
      const data = await this.req<PaginatedResponse<MiroItemRaw>>(url);
      all.push(...data.data);
      cursor = data.cursor;
    } while (cursor);
    return all;
  }

  /**
   * Lista conexões (lines/connectors) de um board. Miro não expõe filtro
   * por frame; o normalizer filtra depois pelos endpoints conhecidos.
   */
  async listConnectors(boardId: string): Promise<MiroItemRaw[]> {
    const all: MiroItemRaw[] = [];
    let cursor: string | undefined;
    do {
      const url = `/v2/boards/${encodeURIComponent(boardId)}/connectors?limit=50${
        cursor ? `&cursor=${cursor}` : ""
      }`;
      const data = await this.req<PaginatedResponse<MiroItemRaw>>(url);
      all.push(...data.data);
      cursor = data.cursor;
    } while (cursor);
    return all;
  }
}
