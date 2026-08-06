import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function MiroBetaBadge({ className }: { className?: string }) {
  return (
    <Badge
      variant="warning"
      className={cn("text-[10px] uppercase tracking-wider", className)}
    >
      BETA
    </Badge>
  );
}
