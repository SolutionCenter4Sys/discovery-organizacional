---
phase: 11-subflows-e-richtext
reviewed: 2026-06-23T21:30:00Z
status: passed
findings:
  critical: 0
  warning: 1
---

# Phase 11: Code Review

**Status:** passed

## Warnings

### WR-01: richtextContent em data vs ReactFlowNode

Runtime RF armazena em `data.richtextContent`; serialização promove para `ReactFlowNode.richtextContent` no toFlowNode — consistente com semantic-diff.

## Threat mitigations

- T-11-01: sem dangerouslySetInnerHTML — EditorContent Tiptap only
- T-11-02: Link protocols + validate + toast em URL inválida
