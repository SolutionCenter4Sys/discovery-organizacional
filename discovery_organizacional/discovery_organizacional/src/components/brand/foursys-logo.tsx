import Image from "next/image";
import { cn } from "@/lib/utils";

interface FoursysLogoProps {
  /**
   * `full` = wordmark + losangos (logo completo Foursys)
   * `mark` = versão compacta (sidebar colapsada, favicon, avatar)
   */
  variant?: "full" | "mark";
  /**
   * `dark` = wordmark BRANCO — usar em fundos escuros (azul navy Foursys)
   * `light` = wordmark AZUL NAVY — usar em fundos claros / brancos
   */
  theme?: "dark" | "light";
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_HEIGHTS: Record<NonNullable<FoursysLogoProps["size"]>, number> = {
  xs: 16,
  sm: 20,
  md: 28,
  lg: 36,
  xl: 48,
};

// Proporção aproximada do PNG oficial (largura/altura)
const FULL_RATIO = 3.2;

export function FoursysLogo({
  variant = "full",
  theme = "dark",
  size = "md",
  className,
}: FoursysLogoProps) {
  const height = SIZE_HEIGHTS[size];
  const src =
    theme === "dark"
      ? "/brand/foursys-full-dark.png"
      : "/brand/foursys-full-light.png";

  if (variant === "mark") {
    // Recorta visualmente para mostrar só os losangos do canto direito.
    // Usamos clip + offset para isolar o cluster sem precisar de outro arquivo.
    const markHeight = height;
    const fullWidth = Math.round(markHeight * FULL_RATIO);
    return (
      <span
        className={cn("inline-flex items-center justify-center", className)}
        style={{
          width: markHeight,
          height: markHeight,
          overflow: "hidden",
          position: "relative",
        }}
        aria-label="Foursys"
      >
        <Image
          src={src}
          alt="Foursys"
          width={fullWidth}
          height={markHeight}
          priority
          style={{
            position: "absolute",
            right: 0,
            top: 0,
            height: markHeight,
            width: fullWidth,
            objectFit: "contain",
          }}
        />
      </span>
    );
  }

  const width = Math.round(height * FULL_RATIO);

  return (
    <span
      className={cn("inline-flex items-center", className)}
      aria-label="Foursys"
    >
      <Image
        src={src}
        alt="Foursys"
        width={width}
        height={height}
        priority
        style={{ height, width: "auto" }}
      />
    </span>
  );
}
