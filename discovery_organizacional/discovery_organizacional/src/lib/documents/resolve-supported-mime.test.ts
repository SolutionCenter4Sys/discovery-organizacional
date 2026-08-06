import { describe, expect, it } from "vitest";
import { resolveSupportedMime } from "./resolve-supported-mime";

describe("resolveSupportedMime", () => {
  it("aceita text/vtt com parâmetro charset", () => {
    expect(
      resolveSupportedMime({
        type: "text/vtt; charset=utf-8",
        name: "transcript.vtt",
      })
    ).toBe("text/vtt");
  });

  it("resolve por extensão quando type é application/octet-stream", () => {
    expect(
      resolveSupportedMime({
        type: "application/octet-stream",
        name: "Gravação para Discovery.vtt",
      })
    ).toBe("text/vtt");
  });

  it("resolve DOCX por extensão", () => {
    expect(
      resolveSupportedMime({
        type: "",
        name: "manual.docx",
      })
    ).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );
  });
});
