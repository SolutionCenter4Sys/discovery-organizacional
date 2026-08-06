import { connection } from "next/server";
import { isProdDeploy } from "@/lib/app-env";

export async function HomologacaoBadge() {
  // Lê APP_ENV em runtime (Docker/Easypanel), não no build estático.
  await connection();
  if (isProdDeploy()) return null;

  return (
    <div
      className="fixed top-0 right-0 z-[9999] overflow-hidden pointer-events-none"
      style={{ width: 140, height: 140 }}
      aria-label="Ambiente de Homologação"
    >
      <div
        style={{
          position: "absolute",
          top: 34,
          right: -36,
          width: 160,
          transform: "rotate(45deg)",
          backgroundColor: "#eab308",
          color: "#000",
          textAlign: "center",
          fontWeight: 700,
          fontSize: 11,
          letterSpacing: "0.08em",
          padding: "5px 0",
          boxShadow: "0 2px 8px rgba(0,0,0,0.4)",
          userSelect: "none",
        }}
      >
        HOMOLOGAÇÃO
      </div>
    </div>
  );
}
