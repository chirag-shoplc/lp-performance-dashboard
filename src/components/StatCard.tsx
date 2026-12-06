import { Card } from "@/components/ui/Card";
import clsx from "clsx";
import type { LucideIcon } from "lucide-react";

export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  accent = "emerald",
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: LucideIcon;
  accent?: "emerald" | "sky" | "amber" | "red";
}) {
  const accents: Record<string, string> = {
    emerald: "from-emerald-400/20 to-emerald-600/5 text-emerald-400",
    sky: "from-sky-400/20 to-sky-600/5 text-sky-400",
    amber: "from-amber-400/20 to-amber-600/5 text-amber-400",
    red: "from-red-400/20 to-red-600/5 text-red-400",
  };

  return (
    <Card className="p-5 relative overflow-hidden">
      <div
        className={clsx(
          "absolute -top-6 -right-6 h-24 w-24 rounded-full bg-gradient-to-br blur-xl",
          accents[accent]
        )}
      />
      <div className="relative flex items-start justify-between">
        <div>
          <div className="text-xs font-medium text-slate-400">{label}</div>
          <div className="text-2xl font-semibold text-white mt-1.5 tabular-nums">
            {value}
          </div>
          {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
        </div>
        <div
          className={clsx(
            "h-9 w-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center",
            accents[accent].split(" ").pop()
          )}
        >
          <Icon className="h-4.5 w-4.5" />
        </div>
      </div>
    </Card>
  );
}
