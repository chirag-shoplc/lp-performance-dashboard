import clsx from "clsx";
import { GRADE_COLOR, type Grade } from "@/lib/grading";

export function GradeBadge({
  grade,
  score,
  size = "md",
}: {
  grade: string | null | undefined;
  score?: number | null;
  size?: "sm" | "md" | "lg";
}) {
  if (!grade) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
        <span className="h-6 w-6 rounded-full border border-dashed border-slate-700 flex items-center justify-center text-[10px]">
          —
        </span>
        Not run
      </span>
    );
  }

  const color = GRADE_COLOR[grade as Grade] || "#9c9c9c";
  const dims = size === "lg" ? "h-14 w-14 text-xl" : size === "sm" ? "h-6 w-6 text-[11px]" : "h-9 w-9 text-sm";

  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={clsx(
          "rounded-full flex items-center justify-center font-bold shrink-0",
          dims
        )}
        style={{
          color,
          background: `${color}1a`,
          border: `1.5px solid ${color}55`,
        }}
      >
        {grade}
      </span>
      {score != null && size !== "sm" && (
        <span className="text-xs text-slate-400 font-variant-numeric tabular-nums">
          {score}%
        </span>
      )}
    </span>
  );
}
