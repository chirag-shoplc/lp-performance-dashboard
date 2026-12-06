"use client";

/** Errors from the last GTmetrix run, plus the remaining API credits. */
export function RunnerNotes({
  errors,
  creditsLeft,
}: {
  errors: string[];
  creditsLeft: number | null;
}) {
  if (!errors.length && creditsLeft == null) return null;
  return (
    <div className="mt-3 flex flex-col gap-1 text-xs">
      {errors.map((e, i) => (
        <p
          key={i}
          className="rounded-md border border-red-500/20 bg-red-500/10 px-2.5 py-1.5 text-red-300"
        >
          {e}
        </p>
      ))}
      {creditsLeft != null && (
        <p className="text-slate-500">
          GTmetrix API credits left: {Math.round(creditsLeft * 10) / 10}
        </p>
      )}
    </div>
  );
}
