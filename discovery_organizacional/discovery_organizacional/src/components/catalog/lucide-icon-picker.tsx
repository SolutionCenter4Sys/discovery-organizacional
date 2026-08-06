"use client";

import { cn } from "@/lib/utils";
import {
  CATALOG_ICON_KEYS,
  resolveCatalogIcon,
} from "@/lib/catalog/lucide-icon-map";

interface LucideIconPickerProps {
  value: string;
  onChange: (iconKey: string) => void;
}

export function LucideIconPicker({ value, onChange }: LucideIconPickerProps) {
  return (
    <div
      className="grid grid-cols-6 gap-2 max-h-48 overflow-y-auto p-1"
      role="listbox"
      aria-label="Selecionar ícone do sistema"
    >
      {CATALOG_ICON_KEYS.map((key) => {
        const Icon = resolveCatalogIcon(key);
        const selected = value === key;
        return (
          <button
            key={key}
            type="button"
            role="option"
            aria-selected={selected}
            aria-label={key}
            title={key}
            onClick={() => onChange(key)}
            className={cn(
              "flex h-10 w-full items-center justify-center rounded-md border transition-colors",
              selected
                ? "border-foursys-accent ring-2 ring-foursys-accent/40 bg-foursys-accent/10"
                : "border-white/10 hover:border-white/20 hover:bg-white/5"
            )}
          >
            <Icon className="h-5 w-5" />
          </button>
        );
      })}
    </div>
  );
}
