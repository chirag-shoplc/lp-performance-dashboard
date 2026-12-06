import { createClient } from "@/lib/supabase/server";
import { StatCard } from "@/components/StatCard";
import { GradeBadge } from "@/components/GradeBadge";
import { StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import type { LandingPage } from "@/lib/types";
import { Activity, Gauge, Smartphone, Monitor } from "lucide-react";
import Link from "next/link";

function avg(nums: (number | null | undefined)[]) {
  const vals = nums.filter((n): n is number => typeof n === "number");
  if (!vals.length) return null;
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

export default async function OverviewPage() {
  const supabase = await createClient();

  const { data: pages } = await supabase
    .from("landing_pages_with_latest_scores")
    .select("*")
    .order("updated_at", { ascending: false });

  const rows = (pages ?? []) as LandingPage[];
  const active = rows.filter((r) => r.status === "active");

  const avgMobile = avg(active.map((r) => r.mobile_performance_score));
  const avgDesktop = avg(active.map((r) => r.desktop_performance_score));

  const needsAttention = active.filter((r) => {
    const grades = [r.mobile_grade, r.desktop_grade].filter(Boolean);
    return grades.some((g) => g === "D" || g === "E" || g === "F");
  });

  const neverRun = active.filter(
    (r) => !r.mobile_grade && !r.desktop_grade
  );

  const worstPerformers = [...active]
    .filter((r) => r.mobile_performance_score != null || r.desktop_performance_score != null)
    .sort((a, b) => {
      const aScore = Math.min(
        a.mobile_performance_score ?? 100,
        a.desktop_performance_score ?? 100
      );
      const bScore = Math.min(
        b.mobile_performance_score ?? 100,
        b.desktop_performance_score ?? 100
      );
      return aScore - bScore;
    })
    .slice(0, 6);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-white tracking-tight">
          Overview
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Active Meta landing pages and their latest GTmetrix-style scores.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Active landing pages"
          value={active.length}
          sub={`${rows.length} total tracked`}
          icon={Activity}
          accent="emerald"
        />
        <StatCard
          label="Avg. mobile score"
          value={avgMobile != null ? `${avgMobile}%` : "—"}
          sub="Across active pages"
          icon={Smartphone}
          accent="sky"
        />
        <StatCard
          label="Avg. desktop score"
          value={avgDesktop != null ? `${avgDesktop}%` : "—"}
          sub="Across active pages"
          icon={Monitor}
          accent="sky"
        />
        <StatCard
          label="Needs attention"
          value={needsAttention.length}
          sub={`${neverRun.length} never scored`}
          icon={Gauge}
          accent={needsAttention.length ? "red" : "emerald"}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <Card className="lg:col-span-3 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">
              Lowest-scoring active pages
            </h2>
            <Link
              href="/pages"
              className="text-xs text-emerald-400 hover:text-emerald-300"
            >
              View all →
            </Link>
          </div>
          <div className="flex flex-col divide-y divide-white/5">
            {worstPerformers.length === 0 && (
              <p className="text-sm text-slate-500 py-6 text-center">
                No scores yet — run your first check from the Landing Pages
                tab.
              </p>
            )}
            {worstPerformers.map((p) => (
              <Link
                key={p.id}
                href={`/pages/${p.id}`}
                className="flex items-center justify-between gap-3 py-3 hover:bg-white/[0.03] -mx-2 px-2 rounded-lg transition"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-100 truncate">
                    {p.theme || p.product || p.url}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {p.campaign_name || "Manual entry"}
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500">
                    <Smartphone className="h-3 w-3" />
                    <GradeBadge
                      grade={p.mobile_grade}
                      score={p.mobile_performance_score}
                      size="sm"
                    />
                  </div>
                  <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500">
                    <Monitor className="h-3 w-3" />
                    <GradeBadge
                      grade={p.desktop_grade}
                      score={p.desktop_performance_score}
                      size="sm"
                    />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-2 p-5">
          <h2 className="text-sm font-semibold text-white mb-4">
            Recently updated
          </h2>
          <div className="flex flex-col divide-y divide-white/5">
            {rows.slice(0, 8).map((p) => (
              <Link
                key={p.id}
                href={`/pages/${p.id}`}
                className="flex items-center justify-between gap-3 py-3 hover:bg-white/[0.03] -mx-2 px-2 rounded-lg transition"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-100 truncate">
                    {p.theme || p.product || p.url}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {p.product}
                  </div>
                </div>
                <StatusBadge status={p.status} />
              </Link>
            ))}
            {rows.length === 0 && (
              <p className="text-sm text-slate-500 py-6 text-center">
                Nothing tracked yet.
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
