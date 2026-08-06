# Phase 54: Classify API + Eventos - Context

**Gathered:** 2026-07-20
**Status:** Ready for planning / executed
**Mode:** Autonomous auto-aceito (AIR-02/03)

<domain>
## Phase Boundary
POST /api/catalog/classify hybrid + eventos + anti-hallucination.
</domain>

<decisions>
## Implementation Decisions
- Hybrid RRF lexical+semantic
- Status matched|needs_clarification|no_match|out_of_scope
- Persist catalog_classify_events
- Reject service_id fora da shortlist
</decisions>

<code_context>
## Existing Code Insights
Phase 52/53 services + embeddings
</code_context>

<specifics>
No specific requirements beyond ROADMAP/AI-SPEC.
</specifics>

<deferred>
Chat UI conversacional → future
</deferred>
