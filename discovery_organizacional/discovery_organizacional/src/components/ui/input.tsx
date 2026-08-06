import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-9 w-full min-w-0 rounded-lg border border-white/10 bg-foursys-surface/40 px-3 py-1 text-base text-foursys-text transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foursys-text placeholder:text-foursys-text-dim hover:border-white/20 focus-visible:border-foursys-primary focus-visible:ring-2 focus-visible:ring-foursys-primary/30 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-foursys-danger aria-invalid:ring-2 aria-invalid:ring-foursys-danger/30 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
