"use client";

import { useRef, useState } from "react";
import type { Device } from "@/lib/types";

interface RunTarget {
  pageId: string;
  devices: Device[];
}

type StartedJob =
  | { device: Device; testId: string }
  | { device: Device; error: string; retryable: boolean; fatal: boolean };

// GTmetrix PRO runs up to 8 tests at once. 3 pages x 2 devices = 6 tests in
// flight, leaving headroom for tests started from GTmetrix's own site.
const PAGE_CONCURRENCY = 3;
const POLL_MS = 3_000; // GTmetrix's recommended poll interval
const START_RETRY_MS = 10_000; // when GTmetrix says it's busy (429)
const MAX_WAIT_MS = 8 * 60_000; // give up on a single test after this

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function postJson<T>(url: string, body: unknown): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return (await res.json()) as T;
  } catch {
    return null; // network blip or non-JSON (e.g. a gateway timeout)
  }
}

export function useScoreRunner(onPageDone?: (pageId: string) => void) {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [active, setActive] = useState<string[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [creditsLeft, setCreditsLeft] = useState<number | null>(null);
  const cancelRef = useRef(false);
  const fatalRef = useRef(false);

  const stopped = () => cancelRef.current || fatalRef.current;
  const addError = (msg: string) => setErrors((e) => [...e, msg]);

  async function runDevice(
    pageId: string,
    device: Device,
    label: string,
    firstJob: StartedJob | undefined
  ) {
    const deadline = Date.now() + MAX_WAIT_MS;
    let job = firstJob;

    // 1. Get a test queued (retrying while GTmetrix is at its concurrency limit).
    while (!job || !("testId" in job)) {
      if (stopped()) return;
      if (job) {
        if (job.fatal) {
          fatalRef.current = true;
          addError(job.error);
          return;
        }
        if (!job.retryable || Date.now() > deadline) {
          addError(`${label} (${device}): ${job.error}`);
          return;
        }
        await sleep(START_RETRY_MS);
        if (stopped()) return;
      }
      const res = await postJson<{
        jobs?: StartedJob[];
        creditsLeft?: number | null;
        error?: string;
      }>("/api/score/run", { pageId, devices: [device] });
      if (res?.creditsLeft != null) setCreditsLeft(res.creditsLeft);
      job = res?.jobs?.[0] ?? {
        device,
        error: res?.error || "Could not start the test",
        retryable: !res?.error,
        fatal: false,
      };
    }

    // 2. Poll until the report is ready and saved.
    const testId = job.testId;
    while (Date.now() < deadline) {
      await sleep(POLL_MS);
      if (cancelRef.current) return;
      const res = await postJson<{
        state: string;
        error?: string;
        fatal?: boolean;
      }>("/api/score/poll", { pageId, device, testId });
      if (!res) continue;
      if (res.state === "completed") return;
      if (res.state === "error") {
        if (res.fatal) fatalRef.current = true;
        addError(
          res.fatal ? res.error || "GTmetrix error" : `${label} (${device}): ${res.error}`
        );
        return;
      }
    }
    addError(`${label} (${device}): GTmetrix test timed out`);
  }

  async function runMany(
    targets: RunTarget[],
    labelFor?: (pageId: string) => string
  ) {
    if (!targets.length) return;
    cancelRef.current = false;
    fatalRef.current = false;
    setErrors([]);
    setRunning(true);
    setProgress({ done: 0, total: targets.length });

    let next = 0;
    let done = 0;

    async function worker() {
      while (next < targets.length && !stopped()) {
        const target = targets[next++];
        const label = labelFor?.(target.pageId) ?? "Page";
        setActive((a) => [...a, label]);

        // One request starts every device; any that GTmetrix couldn't take
        // yet is retried on its own inside runDevice.
        const started = await postJson<{
          jobs?: StartedJob[];
          creditsLeft?: number | null;
        }>("/api/score/run", target);
        if (started?.creditsLeft != null) setCreditsLeft(started.creditsLeft);
        await Promise.all(
          target.devices.map((device) =>
            runDevice(
              target.pageId,
              device,
              label,
              started?.jobs?.find((j) => j.device === device)
            )
          )
        );

        setActive((a) => {
          const i = a.indexOf(label);
          return i < 0 ? a : [...a.slice(0, i), ...a.slice(i + 1)];
        });
        done++;
        setProgress({ done, total: targets.length });
        onPageDone?.(target.pageId);
      }
    }

    await Promise.all(
      Array.from({ length: Math.min(PAGE_CONCURRENCY, targets.length) }, worker)
    );

    setRunning(false);
    setActive([]);
  }

  function cancel() {
    cancelRef.current = true;
  }

  return {
    running,
    progress,
    currentLabel: active.length ? active.join(", ") : null,
    errors,
    creditsLeft,
    runMany,
    cancel,
  };
}
