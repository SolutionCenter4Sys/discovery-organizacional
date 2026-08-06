import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const pagePath = join(process.cwd(), "src/app/processes/[id]/page.tsx");
const pageSrc = readFileSync(pagePath, "utf8");

describe("PROD-01 process detail — jornada v2.9", () => {
  it('defaults to fluxo step when no tab param', () => {
    expect(pageSrc).toMatch(/return \{ step: "fluxo", deepLink: false \}/);
  });

  it("maps legacy tab aliases to new steps", () => {
    expect(pageSrc).toMatch(/quick: "avaliacao"/);
    expect(pageSrc).toMatch(/deep: "avaliacao"/);
    expect(pageSrc).toMatch(/results: "fluxo"/);
    expect(pageSrc).toMatch(/potencial: "potencial"/);
  });

  it("syncs tab query param when navigating steps", () => {
    expect(pageSrc).toMatch(/navigateToStep/);
    expect(pageSrc).toMatch(/params\.set\("tab", step\)/);
  });

  it('initializes activeStep from resolveInitialStep', () => {
    expect(pageSrc).toMatch(/useState<StepId>\(initial\.step\)/);
  });

  it("defines the four v2.9 step ids", () => {
    expect(pageSrc).toMatch(
      /type StepId = "docs" \| "fluxo" \| "avaliacao" \| "potencial"/
    );
  });
});
