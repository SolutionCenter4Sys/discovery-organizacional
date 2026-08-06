import { describe, expect, it } from "vitest";
import { advanceSmoothImportProgress } from "./import-progress-smooth";
import { creepCeilingPercent, stageFromPercent } from "./import-progress";

describe("advanceSmoothImportProgress", () => {
  it("avança gradualmente durante etapa extract sem eventos novos", () => {
    let display = 55;
    let last = advanceSmoothImportProgress(
      {
        displayPercent: display,
        targetPercent: 55,
        targetStageId: "extract",
        failed: false,
        active: true,
        includePersist: false,
      },
      50
    );
    for (let i = 0; i < 40; i++) {
      last = advanceSmoothImportProgress(
        {
          displayPercent: display,
          targetPercent: 55,
          targetStageId: "extract",
          failed: false,
          active: true,
          includePersist: false,
        },
        50
      );
      display = last.displayPercent;
    }
    expect(display).toBeGreaterThan(56);
    expect(display).toBeLessThanOrEqual(creepCeilingPercent("extract", false));
    expect(last.displayStageId).toBe("extract");
  });

  it("persegue alvo real quando servidor envia salto grande", () => {
    let display = 10;
    for (let i = 0; i < 80; i++) {
      const out = advanceSmoothImportProgress(
        {
          displayPercent: display,
        targetPercent: 88,
        targetStageId: "normalize",
        failed: false,
        active: true,
        includePersist: false,
        },
        40
      );
      display = out.displayPercent;
    }
    expect(display).toBeGreaterThan(40);
    expect(display).toBeLessThanOrEqual(88);
  });

  it("converge para 100% quando alvo é complete", () => {
    let display = 90;
    for (let i = 0; i < 60; i++) {
      const out = advanceSmoothImportProgress(
        {
          displayPercent: display,
        targetPercent: 100,
        targetStageId: "complete",
        failed: false,
        active: true,
        includePersist: false,
        },
        40
      );
      display = out.displayPercent;
    }
    expect(display).toBe(100);
  });

  it("não avança quando inativo ou em falha", () => {
    const out = advanceSmoothImportProgress(
      {
        displayPercent: 42,
        targetPercent: 88,
        targetStageId: null,
        failed: true,
        active: true,
      },
      100
    );
    expect(out.displayPercent).toBe(42);
  });
});

describe("stageFromPercent", () => {
  it("mapeia percentuais às etapas do pipeline", () => {
    expect(stageFromPercent(5, false).id).toBe("upload");
    expect(stageFromPercent(12, false).id).toBe("detect");
    expect(stageFromPercent(55, false).id).toBe("extract");
    expect(stageFromPercent(100, false).id).toBe("normalize");
  });
});

describe("creepCeilingPercent", () => {
  it("limita avanço estimado antes da próxima etapa", () => {
    expect(creepCeilingPercent("extract", false)).toBe(72);
    expect(creepCeilingPercent("upload", false)).toBe(12);
  });
});
