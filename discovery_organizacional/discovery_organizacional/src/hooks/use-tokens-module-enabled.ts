"use client";

import { useEffect, useState } from "react";

/**
 * Flag Tokens no client via API (runtime), sem depender de NEXT_PUBLIC no build.
 */
export function useTokensModuleEnabled(): boolean | null {
  const [enabled, setEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/tokens/status", {
          credentials: "include",
        });
        if (!res.ok) {
          if (!cancelled) setEnabled(false);
          return;
        }
        const data = (await res.json()) as { enabled?: boolean };
        if (!cancelled) setEnabled(Boolean(data.enabled));
      } catch {
        if (!cancelled) setEnabled(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return enabled;
}
