interface AmbientBackgroundProps {
  variant?: "default" | "login" | "dashboard";
}

/**
 * Ambient blobs sutis para dar profundidade ao dark theme.
 * Azul primary no topo, laranja accent no rodapé — proporção respeitada.
 */
export function AmbientBackground({
  variant = "default",
}: AmbientBackgroundProps) {
  if (variant === "login") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="ambient-blob"
          style={{
            width: 600,
            height: 600,
            top: "-10%",
            left: "-10%",
            background: "rgb(var(--c-primary))",
            opacity: 0.18,
          }}
        />
        <div
          className="ambient-blob"
          style={{
            width: 500,
            height: 500,
            bottom: "-15%",
            right: "-10%",
            background: "rgb(var(--c-accent))",
            opacity: 0.12,
          }}
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div
        className="ambient-blob"
        style={{
          width: 500,
          height: 500,
          top: "-15%",
          left: "-5%",
          background: "rgb(var(--c-primary))",
          opacity: 0.1,
        }}
      />
      <div
        className="ambient-blob"
        style={{
          width: 400,
          height: 400,
          bottom: "-10%",
          right: "-5%",
          background: "rgb(var(--c-accent))",
          opacity: 0.08,
        }}
      />
    </div>
  );
}
