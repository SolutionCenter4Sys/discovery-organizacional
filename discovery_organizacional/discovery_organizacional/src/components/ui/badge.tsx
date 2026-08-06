import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-primary/20 text-foursys-text border-primary/30 [a]:hover:bg-primary/30",
        secondary:
          "bg-white/5 text-foursys-text-muted border-white/10 [a]:hover:bg-white/10",
        destructive:
          "bg-foursys-danger/15 text-foursys-danger border-foursys-danger/30 [a]:hover:bg-foursys-danger/25",
        outline:
          "border-white/10 text-foursys-text-muted [a]:hover:bg-white/5 [a]:hover:text-foursys-text",
        ghost:
          "hover:bg-white/5 hover:text-foursys-text",
        link: "text-foursys-primary underline-offset-4 hover:underline",
        accent:
          "bg-foursys-accent/15 text-foursys-accent border-foursys-accent/40 [a]:hover:bg-foursys-accent/25",
        success:
          "bg-foursys-success/15 text-foursys-success border-foursys-success/30",
        warning:
          "bg-foursys-warning/15 text-foursys-warning border-foursys-warning/30",
        info:
          "bg-foursys-info/15 text-foursys-info border-foursys-info/30",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
