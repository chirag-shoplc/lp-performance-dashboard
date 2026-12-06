import { extractScoreResult, type ScoreResult } from "./grading";

export type Device = "mobile" | "desktop";

const PSI_ENDPOINT =
  "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";

export class PageSpeedError extends Error {}

/**
 * Runs a PageSpeed Insights audit for a URL and returns a ScoreResult in the
 * same shape gt-local uses locally. PSI wraps real Lighthouse under the hood
 * (strategy=mobile applies Lighthouse's stock "Slow 4G + mid-tier CPU"
 * throttling; strategy=desktop uses Lighthouse's desktop config) — same
 * engine and same idea as gt-local's --mobile/--desktop flags.
 */
export async function runPageSpeed(
  url: string,
  device: Device
): Promise<ScoreResult> {
  const apiKey = process.env.PAGESPEED_API_KEY;
  const params = new URLSearchParams({
    url,
    strategy: device,
    category: "performance",
  });
  if (apiKey) params.set("key", apiKey);

  const res = await fetch(`${PSI_ENDPOINT}?${params.toString()}`, {
    // PSI audits can take 20-40s; give it room.
    signal: AbortSignal.timeout(55_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new PageSpeedError(
      `PageSpeed Insights request failed (${res.status}): ${body.slice(0, 300)}`
    );
  }

  const data = await res.json();
  const lhr = data.lighthouseResult;
  if (!lhr) {
    throw new PageSpeedError(
      "PageSpeed Insights returned no Lighthouse result — the page may be unreachable or blocking automated requests."
    );
  }

  return extractScoreResult(lhr);
}
