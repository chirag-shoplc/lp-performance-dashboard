import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fetchActiveLandingPagesFromSheet } from "@/lib/google-sheets";

export const maxDuration = 30;

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let rows;
  try {
    rows = await fetchActiveLandingPagesFromSheet();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sheet fetch failed" },
      { status: 502 }
    );
  }

  if (!rows.length) {
    return NextResponse.json({ upserted: 0, deactivated: 0 });
  }

  // Upsert every active sheet row (matched by a stable hash of
  // campaign+ad set+URL so re-running this never creates duplicates).
  const { error: upsertError, data: upserted } = await supabase
    .from("landing_pages")
    .upsert(rows, { onConflict: "sheet_row_key" })
    .select("id");

  if (upsertError) {
    return NextResponse.json({ error: upsertError.message }, { status: 500 });
  }

  // Any page previously synced from the sheet that is no longer in today's
  // Active set has presumably gone Inactive/Aborted in the sheet — reflect
  // that instead of leaving stale "active" rows in the dashboard.
  const currentKeys = rows.map((r) => r.sheet_row_key);
  const { error: deactivateError, data: deactivated } = await supabase
    .from("landing_pages")
    .update({ status: "inactive" })
    .eq("source", "sheet")
    .eq("status", "active")
    .not("sheet_row_key", "in", `(${currentKeys.map((k) => `"${k}"`).join(",")})`)
    .select("id");

  if (deactivateError) {
    return NextResponse.json(
      { error: deactivateError.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    upserted: upserted?.length ?? rows.length,
    deactivated: deactivated?.length ?? 0,
  });
}
