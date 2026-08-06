import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-lg border border-white/10 bg-foursys-surface/40 px-3 py-2 text-base text-foursys-text transition-colors outline-none placeholder:text-foursys-text-dim hover:border-white/20 focus-visible:border-foursys-primary focus-visible:ring-2 focus-visible:ring-foursys-primary/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-foursys-danger aria-invalid:ring-2 aria-invalid:ring-foursys-danger/30 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
