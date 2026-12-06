"use client";

import { useEffect, useState, use as usePromise } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ExternalLink,
  Smartphone,
  Monitor,
  Zap,
  Pencil,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge, Pill } from "@/components/ui/Badge";
import { GradeBadge } from "@/components/GradeBadge";
import { PageFormModal } from "@/components/PageFormModal";
import { useScoreRunner } from "@/lib/useScoreRunner";
import type { LandingPage, ScoreRecord } from "@/lib/types";
import { formatTemplate } from "@/lib/shopify-template";
import { RunnerNotes } from "@/components/RunnerNotes";

function ReportLink({
  score,
  label = "GTmetrix ↗",
}: {
  score: ScoreRecord;
  label?: string;
}) {
  const url = score.raw?.report_url;
  if (!url) return <span className="text-slate-600">—</span>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="text-emerald-400 hover:text-emerald-300 whitespace-nowrap"
    >
      {label}
    </a>
  );
}

function fmtMs(ms: number | null) {
  if (ms == null) return "—";
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${Math.round(ms)} ms`;
}

export default function PageDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = usePromise(params);
  const [page, setPage] = useState<LandingPage | null>(null);
  const [scores, setScores] = useState<ScoreRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const runner = useScoreRunner();

  async function load() {
    const res = await fetch(`/api/pages/${id}`);
    if (!res.ok) {
      setLoading(false);
      return;
    }
    const data = await res.json();
    setPage(data.page);
    setScores(data.scores || []);
    setLoading(false);
  }

  useEffect(() => {
    // Fetch-on-mount/id-change: setState happens after the awaited fetch
    // resolves, not synchronously within the effect body.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function run(devices: ("mobile" | "desktop")[]) {
    await runner.runMany([{ pageId: id, devices }]);
    load();
  }

  if (loading) {
    return <p className="text-sm text-slate-500">Loading…</p>;
  }
  if (!page) {
    return <p className="text-sm text-slate-500">Landing page not found.</p>;
  }

  const mobileSeries = scores
    .filter((s) => s.device === "mobile")
    .slice()
    .reverse()
    .map((s) => ({
      date: new Date(s.ran_at).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      score: s.performance_score,
    }));
  const desktopSeries = scores
    .filter((s) => s.device === "desktop")
    .slice()
    .reverse()
    .map((s) => ({
      date: new Date(s.ran_at).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      score: s.performance_score,
    }));

  const latestMobile = scores.find((s) => s.device === "mobile");
  const latestDesktop = scores.find((s) => s.device === "desktop");

  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/pages"
        className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 w-fit"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Landing Pages
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-semibold text-white tracking-tight">
              {page.theme || page.product || "Untitled landing page"}
            </h1>
            <StatusBadge status={page.status} />
          </div>
          <a
            href={page.url}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-slate-400 hover:text-emerald-400 flex items-center gap-1.5 mt-1 break-all"
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            {page.url}
          </a>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="secondary" onClick={() => setEditOpen(true)}>
            <Pencil className="h-4 w-4" />
            Edit
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {page.campaign_name && <Pill>Campaign: {page.campaign_name}</Pill>}
        {page.ad_set_name && <Pill>Ad set: {page.ad_set_name}</Pill>}
        {page.product && <Pill>Product: {page.product}</Pill>}
        {page.account && <Pill>Account: {page.account}</Pill>}
        {page.manager && <Pill>Manager: {page.manager}</Pill>}
        {page.promo_code && <Pill>Promo: {page.promo_code}</Pill>}
        {page.lp_code && <Pill>LP code: {page.lp_code}</Pill>}
        {formatTemplate(page.template_type, page.template_name) && (
          <Pill>
            Template: {formatTemplate(page.template_type, page.template_name)}
          </Pill>
        )}
        {page.source === "sheet" && <Pill>Synced from Sheet</Pill>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <Smartphone className="h-4 w-4 text-slate-400" />
              Mobile
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => run(["mobile"])}
              loading={runner.running}
            >
              <Zap className="h-3.5 w-3.5" />
              Run
            </Button>
          </div>
          <GradeBadge
            grade={latestMobile?.grade}
            score={latestMobile?.performance_score}
            size="lg"
          />
          {mobileSeries.length > 1 && (
            <div className="h-24 mt-4 -mx-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={mobileSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                  <XAxis dataKey="date" hide />
                  <YAxis domain={[0, 100]} hide />
                  <Tooltip
                    contentStyle={{
                      background: "#0b0e14",
                      border: "1px solid #ffffff20",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="#38bdf8"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          {latestMobile && (
            <dl className="grid grid-cols-2 gap-2 mt-4 text-xs">
              <div>
                <dt className="text-slate-500">LCP</dt>
                <dd className="text-slate-200">{fmtMs(latestMobile.lcp_ms)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">CLS</dt>
                <dd className="text-slate-200">
                  {latestMobile.cls ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">TBT</dt>
                <dd className="text-slate-200">{fmtMs(latestMobile.tbt_ms)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Structure</dt>
                <dd className="text-slate-200">
                  {latestMobile.structure_score ?? "—"}%
                </dd>
              </div>
            </dl>
          )}
          {latestMobile && (
            <div className="mt-3 text-xs">
              <ReportLink score={latestMobile} label="View GTmetrix report" />
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <Monitor className="h-4 w-4 text-slate-400" />
              Desktop
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => run(["desktop"])}
              loading={runner.running}
            >
              <Zap className="h-3.5 w-3.5" />
              Run
            </Button>
          </div>
          <GradeBadge
            grade={latestDesktop?.grade}
            score={latestDesktop?.performance_score}
            size="lg"
          />
          {desktopSeries.length > 1 && (
            <div className="h-24 mt-4 -mx-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={desktopSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                  <XAxis dataKey="date" hide />
                  <YAxis domain={[0, 100]} hide />
                  <Tooltip
                    contentStyle={{
                      background: "#0b0e14",
                      border: "1px solid #ffffff20",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="#34d399"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          {latestDesktop && (
            <dl className="grid grid-cols-2 gap-2 mt-4 text-xs">
              <div>
                <dt className="text-slate-500">LCP</dt>
                <dd className="text-slate-200">{fmtMs(latestDesktop.lcp_ms)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">CLS</dt>
                <dd className="text-slate-200">{latestDesktop.cls ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">TBT</dt>
                <dd className="text-slate-200">{fmtMs(latestDesktop.tbt_ms)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Structure</dt>
                <dd className="text-slate-200">
                  {latestDesktop.structure_score ?? "—"}%
                </dd>
              </div>
            </dl>
          )}
          {latestDesktop && (
            <div className="mt-3 text-xs">
              <ReportLink score={latestDesktop} label="View GTmetrix report" />
            </div>
          )}
        </Card>
      </div>

      <div className="flex flex-col items-end gap-2">
        <Button
          variant="primary"
          onClick={() => run(["mobile", "desktop"])}
          loading={runner.running}
        >
          <Zap className="h-4 w-4" />
          {runner.running ? "Running on GTmetrix…" : "Run both"}
        </Button>
        <RunnerNotes errors={runner.errors} creditsLeft={runner.creditsLeft} />
      </div>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-white mb-4">Score history</h2>
        {scores.length === 0 ? (
          <p className="text-sm text-slate-500">No scores run yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left text-xs text-slate-500">
                  <th className="py-2 pr-4 font-medium">When</th>
                  <th className="py-2 pr-4 font-medium">Device</th>
                  <th className="py-2 pr-4 font-medium">Grade</th>
                  <th className="py-2 pr-4 font-medium">Performance</th>
                  <th className="py-2 pr-4 font-medium">Structure</th>
                  <th className="py-2 pr-4 font-medium">LCP</th>
                  <th className="py-2 pr-4 font-medium">TBT</th>
                  <th className="py-2 pr-4 font-medium">Report</th>
                </tr>
              </thead>
              <tbody>
                {scores.map((s) => (
                  <tr key={s.id} className="border-b border-white/5">
                    <td className="py-2 pr-4 text-slate-400 whitespace-nowrap">
                      {new Date(s.ran_at).toLocaleString()}
                    </td>
                    <td className="py-2 pr-4 capitalize text-slate-300">
                      {s.device}
                    </td>
                    <td className="py-2 pr-4">
                      <GradeBadge grade={s.grade} size="sm" />
                    </td>
                    <td className="py-2 pr-4 text-slate-200">
                      {s.performance_score ?? "—"}%
                    </td>
                    <td className="py-2 pr-4 text-slate-200">
                      {s.structure_score ?? "—"}%
                    </td>
                    <td className="py-2 pr-4 text-slate-400">
                      {fmtMs(s.lcp_ms)}
                    </td>
                    <td className="py-2 pr-4 text-slate-400">
                      {fmtMs(s.tbt_ms)}
                    </td>
                    <td className="py-2 pr-4">
                      <ReportLink score={s} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <PageFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={load}
        initial={page}
      />
    </div>
  );
}
