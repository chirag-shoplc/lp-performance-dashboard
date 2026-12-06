// GTmetrix REST API v2.0 client (https://gtmetrix.com/api/docs/2.0/).
//
// A GTmetrix test takes 30-90s+, longer than a serverless request should
// wait, so scoring is split in two: startTest() queues a test and returns its
// id at once, then the browser asks pollTest() every few seconds until the
// test completes and its report can be read.

export type Device = "mobile" | "desktop";

const DEFAULT_BASE = "https://gtmetrix.com/api/2.0";
const JSON_API = "application/vnd.api+json";

// Mobile = a phone screen on a 4G connection. simulate_device needs a
// GTmetrix PRO plan. Both can be overridden with env vars.
const DEFAULT_MOBILE_DEVICE = "iphone_16";
const DEFAULT_MOBILE_THROTTLE = "9000/5000/125"; // GTmetrix's "4G" preset

export class GTmetrixError extends Error {
  constructor(
    message: string,
    public status: number,
    /** Worth retrying later: concurrency/rate limit or a GTmetrix outage. */
    public retryable = false,
    /** Every further test will fail the same way (bad key, no credits). */
    public fatal = false
  ) {
    super(message);
  }
}

export interface GTmetrixReport {
  id: string;
  attributes: Record<string, unknown>;
  links: Record<string, string>;
}

export type PollResult =
  | { state: "queued" | "started" }
  | { state: "completed"; report: GTmetrixReport }
  | { state: "error"; error: string };

function base() {
  return (process.env.GTMETRIX_API_BASE || DEFAULT_BASE).replace(/\/$/, "");
}

function authHeader() {
  const key = process.env.GTMETRIX_API_KEY;
  if (!key) {
    throw new GTmetrixError(
      "GTMETRIX_API_KEY is not set in the environment variables.",
      500,
      false,
      true
    );
  }
  // HTTP Basic auth: API key as username, empty password.
  return "Basic " + Buffer.from(`${key}:`).toString("base64");
}

async function request(path: string, init: RequestInit = {}) {
  const url = path.startsWith("http") ? path : `${base()}${path}`;
  try {
    return await fetch(url, {
      ...init,
      cache: "no-store",
      // Handle the "test complete" 303 ourselves so auth is never dropped
      // on the redirect.
      redirect: "manual",
      signal: AbortSignal.timeout(20_000),
      headers: {
        Authorization: authHeader(),
        Accept: JSON_API,
        ...(init.headers || {}),
      },
    });
  } catch (err) {
    if (err instanceof GTmetrixError) throw err;
    throw new GTmetrixError(
      `Could not reach GTmetrix: ${err instanceof Error ? err.message : err}`,
      503,
      true
    );
  }
}

async function toError(res: Response): Promise<GTmetrixError> {
  let detail = "";
  try {
    const body = await res.json();
    const e = body?.errors?.[0];
    if (e) detail = [e.title, e.detail].filter(Boolean).join(" — ");
  } catch {
    // non-JSON error body
  }
  const s = res.status;
  const messages: Record<number, string> = {
    401: "GTmetrix rejected the API key (401). Check GTMETRIX_API_KEY.",
    402: "Out of GTmetrix API credits (402). They refill daily on your plan.",
    429: "GTmetrix is busy: concurrent test or rate limit reached (429).",
  };
  const message =
    messages[s] ?? `GTmetrix request failed (${s})${detail ? `: ${detail}` : ""}`;
  return new GTmetrixError(
    s === 403 && detail ? `GTmetrix: ${detail} (403)` : message,
    s,
    s === 429 || s >= 500,
    s === 401 || s === 402 || s === 403
  );
}

interface GTmetrixLocation {
  id: string;
  name: string;
  region: string;
  hasAccess: boolean;
}

let locationsCache: { at: number; list: GTmetrixLocation[] } | null = null;

async function listLocations(): Promise<GTmetrixLocation[]> {
  if (locationsCache && Date.now() - locationsCache.at < 60 * 60_000) {
    return locationsCache.list;
  }
  const res = await request("/locations");
  if (!res.ok) throw await toError(res);
  const body = await res.json();
  const list: GTmetrixLocation[] = (body?.data ?? []).map(
    (l: { id: string; attributes?: Record<string, unknown> }) => ({
      id: String(l.id),
      name: String(l.attributes?.name ?? ""),
      region: String(l.attributes?.region ?? ""),
      hasAccess: l.attributes?.account_has_access !== false,
    })
  );
  locationsCache = { at: Date.now(), list };
  return list;
}

/**
 * GTMETRIX_LOCATION may be a location ID ("2") or a name ("London",
 * "Mumbai, India"). Names are matched against GTmetrix's location list.
 * Returns null when unset, so GTmetrix uses the account's default location.
 */
export async function resolveLocation(
  value = process.env.GTMETRIX_LOCATION
): Promise<string | null> {
  const wanted = (value ?? "").trim();
  if (!wanted) return null;
  if (/^\d+$/.test(wanted)) return wanted;

  const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const w = norm(wanted);
  const usable = (await listLocations()).filter((l) => l.hasAccess);
  const match =
    usable.find((l) => norm(l.name) === w) ||
    usable.find((l) => norm(l.name).startsWith(w)) ||
    usable.find((l) => norm(l.name).includes(w));
  if (!match) {
    throw new GTmetrixError(
      `GTMETRIX_LOCATION "${wanted}" doesn't match a GTmetrix test location on your plan. ` +
        `Use one of: ${usable.map((l) => `${l.name} (${l.id})`).join(", ")}.`,
      400,
      false,
      true
    );
  }
  return match.id;
}

export function testAttributes(
  url: string,
  device: Device,
  locationId: string | null = null
) {
  const attributes: Record<string, string | number> = {
    url,
    report: "lighthouse",
  };
  if (locationId) attributes.location = locationId;
  if (device === "mobile") {
    attributes.simulate_device =
      process.env.GTMETRIX_MOBILE_DEVICE || DEFAULT_MOBILE_DEVICE;
    attributes.throttle =
      process.env.GTMETRIX_MOBILE_THROTTLE || DEFAULT_MOBILE_THROTTLE;
  } else if (process.env.GTMETRIX_DESKTOP_THROTTLE) {
    attributes.throttle = process.env.GTMETRIX_DESKTOP_THROTTLE;
  }
  return attributes;
}

/** Queues a GTmetrix test and returns its id (does not wait for it). */
export async function startTest(
  url: string,
  device: Device
): Promise<{ testId: string; creditsLeft: number | null }> {
  const res = await request("/tests", {
    method: "POST",
    headers: { "Content-Type": JSON_API },
    body: JSON.stringify({
      data: {
        type: "test",
        attributes: testAttributes(url, device, await resolveLocation()),
      },
    }),
  });
  if (res.status !== 202 && res.status !== 200) throw await toError(res);
  const body = await res.json();
  const testId = body?.data?.id;
  if (!testId) {
    throw new GTmetrixError("GTmetrix did not return a test id.", 502, true);
  }
  return { testId, creditsLeft: body?.meta?.credits_left ?? null };
}

async function getReport(pathOrId: string): Promise<GTmetrixReport> {
  const path = pathOrId.includes("/") ? pathOrId : `/reports/${pathOrId}`;
  const url = new URL(path, `${base()}/`).toString();
  const res = await request(url);
  if (!res.ok) throw await toError(res);
  const body = await res.json();
  return {
    id: body?.data?.id,
    attributes: body?.data?.attributes ?? {},
    links: body?.data?.links ?? {},
  };
}

/** Checks a test once. Recommended poll interval: 3 seconds. */
export async function pollTest(testId: string): Promise<PollResult> {
  const res = await request(`/tests/${encodeURIComponent(testId)}`);

  if (res.status === 303) {
    const location = res.headers.get("location");
    if (!location) {
      throw new GTmetrixError("GTmetrix redirect had no location.", 502, true);
    }
    return { state: "completed", report: await getReport(location) };
  }
  if (!res.ok) throw await toError(res);

  const body = await res.json();
  const attrs = body?.data?.attributes ?? {};
  if (attrs.state === "error") {
    return { state: "error", error: attrs.error || "GTmetrix test failed." };
  }
  if (attrs.state === "completed" && attrs.report) {
    return { state: "completed", report: await getReport(attrs.report) };
  }
  return { state: attrs.state === "started" ? "started" : "queued" };
}

const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

/** Maps a GTmetrix report onto a row of the `scores` table. */
export function reportToScoreRow(report: GTmetrixReport, testId: string) {
  const a = report.attributes;
  const grade = typeof a.gtmetrix_grade === "string" ? a.gtmetrix_grade : null;
  return {
    performance_score: num(a.performance_score),
    structure_score: num(a.structure_score),
    grade,
    lcp_ms: num(a.largest_contentful_paint),
    cls: num(a.cumulative_layout_shift),
    tbt_ms: num(a.total_blocking_time),
    fcp_ms: num(a.first_contentful_paint),
    speed_index_ms: num(a.speed_index),
    ttfb_ms: num(a.time_to_first_byte),
    raw: {
      provider: "gtmetrix",
      gtmetrix_test_id: testId,
      gtmetrix_report_id: report.id,
      report_url: report.links.report_url ?? null,
      attributes: a,
    },
  };
}
