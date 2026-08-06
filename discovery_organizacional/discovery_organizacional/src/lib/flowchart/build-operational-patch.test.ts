import { describe, expect, it } from "vitest";
import { buildOperationalPatch } from "@/lib/flowchart/build-operational-patch";
import type { CatalogResponsibleRow } from "@/lib/supabase-queries";
import type { CatalogSystem } from "@/types/catalog";

const responsibles: CatalogResponsibleRow[] = [
  {
    id: "r1",
    organization_id: "o1",
    name: "Ana",
    email: null,
    area_id: null,
    created_at: "",
    updated_at: "",
  },
];

const systems: CatalogSystem[] = [
  {
    id: "s1",
    name: "SAP",
    description: "",
    icon_key: "default",
    organization_id: "o1",
    created_at: "",
    updated_at: "",
  },
];

describe("buildOperationalPatch", () => {
  it("monta patch com duração, responsáveis e sistemas", () => {
    const patch = buildOperationalPatch(
      {
        duration: "15",
        sla: "30",
        showAnimations: true,
        selectedResponsibleIds: ["r1"],
        selectedSystemIds: ["s1"],
      },
      responsibles,
      systems
    );
    expect(patch.duration_minutes).toBe(15);
    expect(patch.sla_minutes).toBe(30);
    expect(patch.responsible_ids).toEqual(["r1"]);
    expect(patch.system_ids).toEqual(["s1"]);
    expect(patch.responsavel).toBe("Ana");
    expect(patch.systems).toEqual(["SAP"]);
    expect(patch.show_transfer_animations).toBe(true);
  });

  it("omite nomes quando seleção vazia", () => {
    const patch = buildOperationalPatch(
      {
        duration: "",
        sla: "",
        showAnimations: false,
        selectedResponsibleIds: [],
        selectedSystemIds: [],
      },
      responsibles,
      systems
    );
    expect(patch.responsavel).toBeUndefined();
    expect(patch.systems).toBeUndefined();
    expect(patch.show_transfer_animations).toBe(false);
  });

  it("suporta flush ao trocar de nó sem depender de fechar o painel", () => {
    const patch = buildOperationalPatch(
      {
        duration: "5",
        sla: "",
        showAnimations: true,
        selectedResponsibleIds: [],
        selectedSystemIds: [],
      },
      [],
      []
    );
    expect(patch.duration_minutes).toBe(5);
  });
});
