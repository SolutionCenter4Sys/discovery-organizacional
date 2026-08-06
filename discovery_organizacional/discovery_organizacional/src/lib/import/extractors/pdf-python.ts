/**
 * Helper genérico para rodar scripts Python de extração de PDF via subprocess.
 * O PDF é enviado em base64 no stdin; o script responde JSON no stdout.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const DEFAULT_PYTHON = process.platform === "win32" ? "python" : "python3";

export function resolvePythonScript(name: string): string | null {
  const p = join(process.cwd(), "scripts", name);
  return existsSync(p) ? p : null;
}

export function pythonBinary(): string {
  return process.env.PDF_EXTRACT_PYTHON?.trim() || DEFAULT_PYTHON;
}

/** Executa o script com o PDF em base64 no stdin e devolve o stdout. */
export function runPythonScript(
  scriptPath: string,
  args: string[],
  pdfBuffer: Buffer
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(pythonBinary(), [scriptPath, ...args], {
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, PYTHONIOENCODING: "utf-8" },
    });

    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0 && code !== 2) {
        reject(new Error(stderr.trim() || `python exit ${code}`));
        return;
      }
      resolve(stdout);
    });

    child.stdin.write(pdfBuffer.toString("base64"));
    child.stdin.end();
  });
}
