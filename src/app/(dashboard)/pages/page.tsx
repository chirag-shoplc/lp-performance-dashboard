"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  Monitor,
  Pencil,
  Trash2,
  ExternalLink,
  Zap,
  CheckSquare,
  Square,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { GradeBadge } from "@/components/GradeBadge";
import { PageFormModal } from "@/components/PageFormModal";
import { useScoreRunner } from "@/lib/useScoreRunner";
import type { LandingPage, Device } from "@/lib/types";
import { formatTemplate } from "@/lib/shopify-template";
import { RunnerNotes } from "@/components/RunnerNotes";

const FIELD_CLASS =
  "rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/20 transition";

export default function PagesListPage() {
  const [pages, setPages] = useState<LandingPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("active");
  const [product, setProduct] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LandingPage | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [deviceChoice, setDeviceChoice] = useState<"mobile" | "desktop" | "both">(
    "both"
  );

  const runner = useScoreRunner(() => load());

  async function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (product) params.set("product", product);
    if (search) params.set("q", search);
    const res = await fetch(`/api/pages?${params.toString()}`);
    const data = await res.json();
    setPages(data.pages || []);
    setLoading(false);
  }

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, product, search]);

  const products = useMemo(
    () => Array.from(new Set(pages.map((p) => p.product).filter(Boolean))),
    [pages]
  );

  function devicesFor(choice: "mobile" | "desktop" | "both"): Device[] {
    if (choice === "both") return ["mobile", "desktop"];
    return [choice];
  }

  async function handleSync() {
    setSyncing(true);
    setSyncMsg(null);
    const res = await fetch("/api/sheet/sync", { method: "POST" });
    const data = await res.json();
    setSyncing(false);
    if (!res.ok) {
      setSyncMsg(`Sync failed: ${data.error}`);
      return;
    }
    setSyncMsg(
      `Synced — ${data.upserted} active page(s) updated, ${data.deactivated} marked inactive, ${data.templatesDetected ?? 0} template(s) detected` +
        (data.templateFailures?.length
          ? ` (${data.templateFailures.length} page(s) couldn't be read).`
          : ".")
    );
    load();
  }

  function toggleSelect(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    setSelected((s) =>
      s.size === pages.length ? new Set() : new Set(pages.map((p) => p.id))
    );
  }

  async function runOne(pageId: string, devices: Device[]) {
    await runner.runMany([{ pageId, devices }]);
  }

  async function runSelected() {
    const targets = (selected.size ? pages.filter((p) => selected.has(p.id)) : pages).map(
      (p) => ({ pageId: p.id, devices: devicesFor(deviceChoice) })
    );
    const labelMap = new Map(pages.map((p) => [p.id, p.theme || p.product || p.url]));
    await runner.runMany(targets, (id) => labelMap.get(id) || id);
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this landing page and all its score history?")) return;
    await fetch(`/api/pages/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            Landing Pages
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Campaign landing pages synced from Google Sheets, with on-demand
            performance scores.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={handleSync} loading={syncing}>
            <RefreshCw className="h-4 w-4" />
            Fetch from Sheet
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add page
          </Button>
        </div>
      </div>

      {syncMsg && (
        <div className="text-xs rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-emerald-300 px-3 py-2">
          {syncMsg}
        </div>
      )}

      <Card className="p-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <input
              className={`${FIELD_CLASS} w-full pl-9`}
              placeholder="Search campaign, ad set, product, theme, template, URL…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className={FIELD_CLASS}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="aborted">Aborted</option>
          </select>
          <select
            className={FIELD_CLASS}
            value={product}
            onChange={(e) => setProduct(e.target.value)}
          >
            <option value="">All products</option>
            {products.map((p) => (
              <option key={p} value={p!}>
                {p}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2 lg:border-l lg:border-white/10 lg:pl-3">
            <select
              className={FIELD_CLASS}
              value={deviceChoice}
              onChange={(e) =>
                setDeviceChoice(e.target.value as "mobile" | "desktop" | "both")
              }
            >
              <option value="both">Mobile + Desktop</option>
              <option value="mobile">Mobile only</option>
              <option value="desktop">Desktop only</option>
            </select>
            <Button
              variant="primary"
              onClick={runSelected}
              loading={runner.running}
              title="Run GTmetrix tests for the selected (or all visible) pages"
            >
              <Zap className="h-4 w-4" />
              {selected.size ? `Run (${selected.size})` : "Run all"}
            </Button>
          </div>
        </div>

        {runner.running && (
          <div className="mt-3 flex items-center gap-3">
            <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all"
                style={{
                  width: `${(runner.progress.done / Math.max(runner.progress.total, 1)) * 100}%`,
                }}
              />
            </div>
            <span className="text-xs text-slate-400 whitespace-nowrap max-w-[50%] truncate">
              {runner.progress.done}/{runner.progress.total}
              {runner.currentLabel ? ` · Testing ${runner.currentLabel}` : ""}
            </span>
            <button
              onClick={runner.cancel}
              className="text-xs text-slate-500 hover:text-slate-300"
            >
              Stop
            </button>
          </div>
        )}
        <RunnerNotes errors={runner.errors} creditsLeft={runner.creditsLeft} />
      </Card>

      {/* Desktop table */}
      <Card className="hidden md:block overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-xs text-slate-500">
                <th className="px-4 py-3 w-8">
                  <button onClick={toggleSelectAll}>
                    {selected.size === pages.length && pages.length ? (
                      <CheckSquare className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                </th>
                <th className="px-2 py-3 font-medium">Landing page</th>
                <th className="px-2 py-3 font-medium">Campaign</th>
                <th className="px-2 py-3 font-medium">Template</th>
                <th className="px-2 py-3 font-medium">Status</th>
                <th className="px-2 py-3 font-medium">Mobile</th>
                <th className="px-2 py-3 font-medium">Desktop</th>
                <th className="px-2 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pages.map((p) => (
                <tr
                  key={p.id}
                  className="border-b border-white/5 hover:bg-white/[0.02] group"
                >
                  <td className="px-4 py-3">
                    <button onClick={() => toggleSelect(p.id)}>
                      {selected.has(p.id) ? (
                        <CheckSquare className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Square className="h-4 w-4 text-slate-600" />
                      )}
                    </button>
                  </td>
                  <td className="px-2 py-3 max-w-xs">
                    <Link
                      href={`/pages/${p.id}`}
                      className="text-slate-100 font-medium hover:text-emerald-400 truncate block"
                    >
                      {p.theme || p.product || "Untitled"}
                    </Link>
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-slate-500 hover:text-slate-300 truncate flex items-center gap-1 mt-0.5"
                    >
                      <ExternalLink className="h-3 w-3 shrink-0" />
                      <span className="truncate">{p.url}</span>
                    </a>
                  </td>
                  <td className="px-2 py-3 text-slate-400 max-w-[160px] truncate">
                    {p.campaign_name || "—"}
                  </td>
                  <td className="px-2 py-3 text-slate-400 max-w-[200px] truncate">
                    {formatTemplate(p.template_type, p.template_name) || "—"}
                  </td>
                  <td className="px-2 py-3">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="px-2 py-3">
                    <button
                      onClick={() => runOne(p.id, ["mobile"])}
                      className="hover:scale-105 transition"
                      title="Re-run mobile score"
                    >
                      <GradeBadge
                        grade={p.mobile_grade}
                        score={p.mobile_performance_score}
                        size="sm"
                      />
                    </button>
                  </td>
                  <td className="px-2 py-3">
                    <button
                      onClick={() => runOne(p.id, ["desktop"])}
                      className="hover:scale-105 transition"
                      title="Re-run desktop score"
                    >
                      <GradeBadge
                        grade={p.desktop_grade}
                        score={p.desktop_performance_score}
                        size="sm"
                      />
                    </button>
                  </td>
                  <td className="px-2 py-3">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition">
                      <button
                        onClick={() => {
                          setEditing(p);
                          setModalOpen(true);
                        }}
                        className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-400"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(p.id)}
                        className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && pages.length === 0 && (
            <p className="text-sm text-slate-500 py-10 text-center">
              No landing pages match these filters.
            </p>
          )}
        </div>
      </Card>

      {/* Mobile cards */}
      <div className="md:hidden flex flex-col gap-3">
        {pages.map((p) => (
          <Card key={p.id} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link
                  href={`/pages/${p.id}`}
                  className="text-sm font-medium text-slate-100 hover:text-emerald-400 block truncate"
                >
                  {p.theme || p.product || "Untitled"}
                </Link>
                <div className="text-xs text-slate-500 truncate mt-0.5">
                  {p.campaign_name || "Manual entry"}
                </div>
                {formatTemplate(p.template_type, p.template_name) && (
                  <div className="text-xs text-slate-500 truncate">
                    {formatTemplate(p.template_type, p.template_name)}
                  </div>
                )}
              </div>
              <StatusBadge status={p.status} />
            </div>

            <a
              href={p.url}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-slate-500 flex items-center gap-1 mt-2 truncate"
            >
              <ExternalLink className="h-3 w-3 shrink-0" />
              <span className="truncate">{p.url}</span>
            </a>

            <div className="flex items-center gap-5 mt-3">
              <button
                onClick={() => runOne(p.id, ["mobile"])}
                className="flex items-center gap-1.5"
              >
                <Smartphone className="h-3.5 w-3.5 text-slate-500" />
                <GradeBadge
                  grade={p.mobile_grade}
                  score={p.mobile_performance_score}
                  size="sm"
                />
              </button>
              <button
                onClick={() => runOne(p.id, ["desktop"])}
                className="flex items-center gap-1.5"
              >
                <Monitor className="h-3.5 w-3.5 text-slate-500" />
                <GradeBadge
                  grade={p.desktop_grade}
                  score={p.desktop_performance_score}
                  size="sm"
                />
              </button>
              <div className="flex-1" />
              <button
                onClick={() => {
                  setEditing(p);
                  setModalOpen(true);
                }}
                className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-400"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => handleDelete(p.id)}
                className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </Card>
        ))}
        {!loading && pages.length === 0 && (
          <p className="text-sm text-slate-500 py-10 text-center">
            No landing pages match these filters.
          </p>
        )}
      </div>

      <PageFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={load}
        initial={editing ?? undefined}
      />
    </div>
  );
}
