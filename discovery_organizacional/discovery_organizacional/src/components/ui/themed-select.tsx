"use client";

import { ChevronDownIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export interface ThemedSelectOption {
  value: string;
  label: string;
}

interface ThemedSelectProps {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  options: ThemedSelectOption[];
  placeholder?: string;
  className?: string;
}

/** Sentinel — Base UI RadioItem rejects empty string values. */
const NONE = "__none__";

/**
 * Select estilizado no tema dark do Orchestra.
 * Substitui `<select>` nativo: no Chrome/Edge Windows o popup de `<option>`
 * ignora CSS/inline styles e fica ilegível no dark theme.
 */
export function ThemedSelect({
  id,
  value,
  onValueChange,
  options,
  placeholder = "Selecione…",
  className,
}: ThemedSelectProps) {
  const selected = options.find((o) => o.value === value);
  const label = selected?.label ?? placeholder;
  const radioValue = value === "" ? NONE : value;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        id={id}
        className={cn(
          "flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-white/10 bg-foursys-surface/40 px-3 py-1 text-sm text-foursys-text outline-none transition-colors hover:border-white/20 focus-visible:border-foursys-primary focus-visible:ring-2 focus-visible:ring-foursys-primary/30 data-popup-open:border-foursys-primary",
          className
        )}
      >
        <span className="truncate text-left">{label}</span>
        <ChevronDownIcon className="size-4 shrink-0 opacity-70" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={4}
        className="z-[60] max-h-60 w-(--anchor-width) bg-foursys-surface text-foursys-text ring-white/10"
      >
        <DropdownMenuRadioGroup
          value={radioValue}
          onValueChange={(v) => onValueChange(v === NONE ? "" : v)}
        >
          {options.map((opt) => {
            const itemValue = opt.value === "" ? NONE : opt.value;
            return (
              <DropdownMenuRadioItem
                key={itemValue}
                value={itemValue}
                className="cursor-pointer text-foursys-text focus:bg-foursys-surface-2 focus:text-foursys-text"
              >
                {opt.label}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
