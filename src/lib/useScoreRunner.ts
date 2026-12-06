"use client";

import { useRef, useState } from "react";
import type { Device } from "@/lib/types";

interface RunTarget {
  pageId: string;
  devices: Device[];
}

export function useScoreRunner(onPageDone?: (pageId: string) => void) {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [currentLabel, setCurrentLabel] = useState<string | null>(null);
  const cancelRef = useRef(false);

  async function runMany(
    targets: RunTarget[],
    labelFor?: (pageId: string) => string
  ) {
    if (!targets.length) return;
    cancelRef.current = false;
    setRunning(true);
    setProgress({ done: 0, total: targets.length });

    for (let i = 0; i < targets.length; i++) {
      if (cancelRef.current) break;
      const target = targets[i];
      setCurrentLabel(labelFor?.(target.pageId) ?? target.pageId);

      try {
        await fetch("/api/score/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(target),
        });
      } catch {
        // Keep going — a single failed page (e.g. unreachable URL)
        // shouldn't stop the rest of a bulk run.
      }

      onPageDone?.(target.pageId);
      setProgress({ done: i + 1, total: targets.length });
    }

    setRunning(false);
    setCurrentLabel(null);
  }

  function cancel() {
    cancelRef.current = true;
  }

  return { running, progress, currentLabel, runMany, cancel };
}
