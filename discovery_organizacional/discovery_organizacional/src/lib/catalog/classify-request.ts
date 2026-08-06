import { z } from "zod";
import { callJsonAgent, getOpenAI } from "@/lib/agents/openai-client";
import { EMBEDDING_MODEL } from "@/lib/catalog/compose-service-document";
import { getOrganizationId } from "@/lib/org/context";
import { pool } from "@/lib/db/pool";
import {
  hybridRetrieveCatalogServices,
} from "@/lib/db/catalog-retrieval-queries";
import {
  getCatalogService,
  listCatalogServiceChildren,
  stripTokensFields,
} from "@/lib/db/catalog-services-queries";
import type { CatalogService, CatalogServiceComplexity } from "@/types/catalog";

export const CatalogMatchSchema = z.object({
  service_id: z.string().uuid().nullable(),
  confidence: z.enum(["high", "medium", "low", "none"]),
  needs_clarification: z.boolean(),
  clarification_question: z.string().nullable(),
  out_of_scope: z.boolean().optional(),
  rationale: z.string(),
});

export type CatalogMatch = z.infer<typeof CatalogMatchSchema>;

export type ClassifyStatus =
  | "matched"
  | "needs_clarification"
  | "no_match"
  | "out_of_scope";

export interface ClassifyCatalogInput {
  utterance: string;
  area_id?: string;
  complexidade?: CatalogServiceComplexity;
  top_k?: number;
  actorUserId?: string | null;
}

export interface ClassifyCatalogOutput {
  status: ClassifyStatus;
  service: CatalogService | null;
  confidence: "high" | "medium" | "low" | "none";
  clarification_question: string | null;
  candidates: Array<{ id: string; nome: string; score: number }>;
  retrieval: { mode: string; model: string };
  /** Phase 63 — match em pai com filhos exige escolha de subserviço. */
  requires_triage?: boolean;
  triage_children?: Array<{
    id: string;
    nome: string;
    complexidade: string | null;
    custo_tokens: number | null;
  }>;
  matched_parent_id?: string | null;
}

async function embedUtterance(text: string): Promise<number[] | null> {
  if (!process.env.OPENAI_API_KEY) return null;
  try {
    const emb = await getOpenAI().embeddings.create({
      model: EMBEDDING_MODEL,
      input: text.replace(/\n/g, " "),
      encoding_format: "float",
    });
    return emb.data[0]?.embedding ?? null;
  } catch (err) {
    console.error("[catalog-classify] embed utterance failed", err);
    return null;
  }
}

async function persistEvent(opts: {
  organizationId: string;
  areaId?: string | null;
  utterance: string;
  status: ClassifyStatus;
  confidence: ClassifyCatalogOutput["confidence"];
  serviceId: string | null;
  candidateIds: string[];
  actorUserId?: string | null;
}): Promise<void> {
  await pool.query(
    `INSERT INTO catalog_classify_events
       (organization_id, area_id, utterance, status, confidence, service_id, candidate_ids, actor_user_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      opts.organizationId,
      opts.areaId ?? null,
      opts.utterance,
      opts.status,
      opts.confidence,
      opts.serviceId,
      opts.candidateIds,
      opts.actorUserId ?? null,
    ]
  );
}

/**
 * Classifica utterance sobre shortlist híbrida. Nunca aceita service_id fora dos candidatos.
 */
export async function classifyCatalogRequest(
  input: ClassifyCatalogInput
): Promise<ClassifyCatalogOutput> {
  const org = getOrganizationId();
  const utterance = input.utterance?.trim() ?? "";
  const baseRetrieval = {
    mode: "hybrid",
    model: EMBEDDING_MODEL,
  };

  if (utterance.length < 3) {
    const out: ClassifyCatalogOutput = {
      status: "no_match",
      service: null,
      confidence: "none",
      clarification_question: null,
      candidates: [],
      retrieval: baseRetrieval,
    };
    await persistEvent({
      organizationId: org,
      areaId: input.area_id,
      utterance,
      status: out.status,
      confidence: out.confidence,
      serviceId: null,
      candidateIds: [],
      actorUserId: input.actorUserId,
    });
    return out;
  }

  const queryEmbedding = await embedUtterance(utterance);
  const shortlist = await hybridRetrieveCatalogServices({
    organizationId: org,
    utterance,
    queryEmbedding,
    areaId: input.area_id,
    complexidade: input.complexidade,
    topK: input.top_k ?? 8,
  });

  const candidates = shortlist.map((c) => ({
    id: c.id,
    nome: c.nome,
    score: c.score,
  }));
  const allowedIds = new Set(candidates.map((c) => c.id));

  if (candidates.length === 0) {
    const out: ClassifyCatalogOutput = {
      status: "no_match",
      service: null,
      confidence: "none",
      clarification_question: null,
      candidates,
      retrieval: baseRetrieval,
    };
    await persistEvent({
      organizationId: org,
      areaId: input.area_id,
      utterance,
      status: out.status,
      confidence: out.confidence,
      serviceId: null,
      candidateIds: [],
      actorUserId: input.actorUserId,
    });
    return out;
  }

  let match: CatalogMatch;
  try {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY ausente");
    }
    const raw = await callJsonAgent<CatalogMatch>({
      systemPrompt: `Você classifica pedidos em serviços de catálogo.
Regras:
- Escolha service_id APENAS entre os candidatos fornecidos, ou null.
- Nunca invente UUIDs.
- Se ambíguo, needs_clarification=true e faça uma pergunta curta.
- Se o pedido não for sobre serviços do catálogo, out_of_scope=true.
- Responda só JSON.`,
      userPrompt: JSON.stringify({
        utterance,
        candidates: candidates.map((c) => ({ id: c.id, nome: c.nome })),
      }),
      temperature: 0.1,
      maxTokens: 800,
    });
    const parsed = CatalogMatchSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error("JSON inválido do classificador");
    }
    match = parsed.data;
  } catch (err) {
    console.error("[catalog-classify] llm failed", err);
    const out: ClassifyCatalogOutput = {
      status: "no_match",
      service: null,
      confidence: "none",
      clarification_question: null,
      candidates,
      retrieval: baseRetrieval,
    };
    await persistEvent({
      organizationId: org,
      areaId: input.area_id,
      utterance,
      status: out.status,
      confidence: out.confidence,
      serviceId: null,
      candidateIds: candidates.map((c) => c.id),
      actorUserId: input.actorUserId,
    });
    return out;
  }

  // Anti-hallucination: ID fora da shortlist → no_match
  if (match.service_id && !allowedIds.has(match.service_id)) {
    console.warn(
      "[catalog-classify] hallucinated service_id rejected",
      match.service_id
    );
    const out: ClassifyCatalogOutput = {
      status: "no_match",
      service: null,
      confidence: "none",
      clarification_question: null,
      candidates,
      retrieval: baseRetrieval,
    };
    await persistEvent({
      organizationId: org,
      areaId: input.area_id,
      utterance,
      status: out.status,
      confidence: out.confidence,
      serviceId: null,
      candidateIds: candidates.map((c) => c.id),
      actorUserId: input.actorUserId,
    });
    return out;
  }

  let status: ClassifyStatus = "no_match";
  if (match.out_of_scope) status = "out_of_scope";
  else if (match.needs_clarification) status = "needs_clarification";
  else if (match.service_id) status = "matched";

  let service: CatalogService | null = null;
  let requires_triage = false;
  let triage_children: ClassifyCatalogOutput["triage_children"] = [];
  let matched_parent_id: string | null = null;

  if (status === "matched" && match.service_id) {
    service = await getCatalogService(match.service_id, org);
    if (service) {
      service = stripTokensFields(service);
      const kids = await listCatalogServiceChildren(service.id, org);
      if (kids.length > 0 && !service.parent_service_id) {
        requires_triage = true;
        matched_parent_id = service.id;
        triage_children = kids.map((c) => ({
          id: c.id,
          nome: c.nome,
          complexidade: c.complexidade,
          custo_tokens: c.custo_tokens,
        }));
      }
    }
  }

  const out: ClassifyCatalogOutput = {
    status,
    service,
    confidence: match.confidence,
    clarification_question:
      status === "needs_clarification"
        ? match.clarification_question
        : null,
    candidates,
    retrieval: baseRetrieval,
    requires_triage,
    triage_children,
    matched_parent_id,
  };

  await persistEvent({
    organizationId: org,
    areaId: input.area_id,
    utterance,
    status: out.status,
    confidence: out.confidence,
    serviceId: service?.id ?? null,
    candidateIds: candidates.map((c) => c.id),
    actorUserId: input.actorUserId,
  });

  return out;
}

/** Exposto para testes unitários de anti-hallucination. */
export function rejectHallucinatedId(
  serviceId: string | null,
  allowedIds: Set<string>
): boolean {
  if (!serviceId) return false;
  return !allowedIds.has(serviceId);
}
