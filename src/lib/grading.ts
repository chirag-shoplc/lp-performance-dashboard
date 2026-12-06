// Scoring logic shared by every score run. Ported 1:1 from the gt-local tool
// (the local Lighthouse-based pre-checker this dashboard complements), so a
// score here and a score from gt-local mean the same thing.
//
// GTmetrix's own Grade is a documented blend: Performance score (70%) +
// Structure score (30%). Structure is GTmetrix's proprietary rollup of the
// Lighthouse opportunity/diagnostic audits — not public, so we approximate it
// as the mean score across those audits, same as gt-local does.
//
// Raw Lighthouse Result JSON (from a local run or PSI's `lighthouseResult`
// field) doesn't have official TS types here, hence `any` throughout this
// file — it's third-party, loosely-structured JSON, not our own data model.
/* eslint-disable @typescript-eslint/no-explicit-any */

export type Grade = "A" | "B" | "C" | "D" | "E" | "F";

export interface ScoreMetrics {
  lcp: number | null;
  cls: number | null;
  tbt: number | null;
  fcp: number | null;
  si: number | null;
  ttfb: number | null;
}

export interface ScoreResult {
  performanceScore: number;
  structureScore: number | null;
  blendedScore: number;
  grade: Grade;
  metrics: ScoreMetrics;
  lighthouseVersion?: string;
  fetchTime?: string;
}

export function grade(score100: number): Grade {
  if (score100 >= 90) return "A";
  if (score100 >= 80) return "B";
  if (score100 >= 70) return "C";
  if (score100 >= 60) return "D";
  if (score100 >= 50) return "E";
  return "F";
}

const STRUCTURE_GROUPS = ["load-opportunities", "diagnostics"];

// `lhr` is a raw Lighthouse Result object — either produced locally, or the
// `lighthouseResult` field of a PageSpeed Insights API response (same shape).
export function computeStructureScore100(lhr: any): number | null {
  const auditRefs = lhr?.categories?.performance?.auditRefs ?? [];
  const scored = auditRefs
    .filter((ref: any) => STRUCTURE_GROUPS.includes(ref.group))
    .map((ref: any) => lhr.audits?.[ref.id])
    .filter((a: any) => a && typeof a.score === "number");
  if (!scored.length) return null;
  const avg =
    scored.reduce((sum: number, a: any) => sum + a.score, 0) / scored.length;
  return Math.round(avg * 100);
}

export function blendedScore100(
  performance100: number,
  structure100: number | null
): number {
  if (structure100 == null) return performance100;
  return Math.round(performance100 * 0.7 + structure100 * 0.3);
}

export function extractScoreResult(lhr: any): ScoreResult {
  const performanceScore = Math.round(
    (lhr?.categories?.performance?.score ?? 0) * 100
  );
  const structureScore = computeStructureScore100(lhr);
  const blended = blendedScore100(performanceScore, structureScore);
  const audits = lhr?.audits ?? {};

  return {
    performanceScore,
    structureScore,
    blendedScore: blended,
    grade: grade(blended),
    metrics: {
      lcp: audits["largest-contentful-paint"]?.numericValue ?? null,
      cls: audits["cumulative-layout-shift"]?.numericValue ?? null,
      tbt: audits["total-blocking-time"]?.numericValue ?? null,
      fcp: audits["first-contentful-paint"]?.numericValue ?? null,
      si: audits["speed-index"]?.numericValue ?? null,
      ttfb: audits["server-response-time"]?.numericValue ?? null,
    },
    lighthouseVersion: lhr?.lighthouseVersion,
    fetchTime: lhr?.fetchTime,
  };
}

export const GRADE_COLOR: Record<Grade, string> = {
  A: "#16c784",
  B: "#6aabf1",
  C: "#fbb315",
  D: "#f18a59",
  E: "#f0702e",
  F: "#dc3c3d",
};
