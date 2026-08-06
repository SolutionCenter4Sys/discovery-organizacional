#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFiles } from "./load-env.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
loadEnvFiles(ROOT);

const pdfPath =
  process.env.IMPORT_FIXTURE_PDF_PATH ??
  "C:\\Users\\PedroRobertRezende\\Downloads\\003 Negócios 1.pdf";

const buf = readFileSync(pdfPath);
const { renderPdfFullPage, isFullPageAvailable } = await import(
  "../src/lib/import/extractors/pdf-strips.ts"
);
const { getOpenAI, AGENT_MODEL } = await import("../src/lib/agents/openai-client.ts");
const { VISION_SYSTEM_PROMPT, buildVisionUserPrompt } = await import(
  "../src/lib/import/extractors/vision-prompts.ts"
);
const { zodResponseFormat } = await import("openai/helpers/zod");
const { visionGraphLlmSchema } = await import(
  "../src/lib/import/extractors/vision-schema.ts"
);

const page = await renderPdfFullPage(buf, 4);
if (!isFullPageAvailable(page)) throw new Error("PyMuPDF indisponível");
const png = Buffer.from(page.b64, "base64");
const userText = buildVisionUserPrompt("003 Negócios 1.pdf");

const completion = await getOpenAI().chat.completions.parse({
  model: AGENT_MODEL,
  temperature: 0.1,
  max_tokens: 16384,
  messages: [
    { role: "system", content: VISION_SYSTEM_PROMPT },
    {
      role: "user",
      content: [
        {
          type: "image_url",
          image_url: {
            url: `data:image/png;base64,${png.toString("base64")}`,
            detail: "high",
          },
        },
        { type: "text", text: userText },
      ],
    },
  ],
  response_format: zodResponseFormat(visionGraphLlmSchema, "vision_import_graph"),
});

const u = completion.usage ?? {};
const parsed = completion.choices[0]?.message?.parsed;
console.log(
  JSON.stringify(
    {
      model: AGENT_MODEL,
      imagePx: { w: page.width, h: page.height, bytes: png.length },
      promptChars: { system: VISION_SYSTEM_PROMPT.length, user: userText.length },
      usage: u,
      finish_reason: completion.choices[0]?.finish_reason,
      graph: {
        nodes: parsed?.nodes?.length ?? 0,
        edges: parsed?.edges?.length ?? 0,
      },
      costUsd: null,
    },
    null,
    2
  )
);
