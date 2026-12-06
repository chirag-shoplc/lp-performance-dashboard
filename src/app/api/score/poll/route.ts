import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { GTmetrixError, pollTest, reportToScoreRow } from "@/lib/gtmetrix";

export const maxDuration = 30;

/**
 * Checks one GTmetrix test. When it has completed, its report is saved as a
 * score (once — repeated polls of the same test return the saved row).
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { pageId, device, testId } = body as {
    pageId?: string;
    device?: string;
    testId?: string;
  };
  if (!pageId || !testId || (device !== "mobile" && device !== "desktop")) {
    return NextResponse.json(
      { error: "pageId, device and testId are required" },
      { status: 400 }
    );
  }

  const { data: existing } = await supabase
    .from("scores")
    .select("*")
    .eq("landing_page_id", pageId)
    .eq("raw->>gtmetrix_test_id", testId)
    .maybeSingle();
  if (existing) {
    return NextResponse.json({ state: "completed", score: existing });
  }

  let result;
  try {
    result = await pollTest(testId);
  } catch (err) {
    const e =
      err instanceof GTmetrixError
        ? err
        : new GTmetrixError(String(err), 500, true);
    // A failed check (network blip, rate limit) isn't a failed test: tell
    // the browser to keep polling unless the error can't clear by itself.
    return NextResponse.json({
      state: e.fatal ? "error" : "pending",
      error: e.message,
      fatal: e.fatal,
    });
  }

  if (result.state === "error") {
    return NextResponse.json({ state: "error", error: result.error });
  }
  if (result.state !== "completed") {
    return NextResponse.json({ state: result.state });
  }

  const { data: score, error: insertError } = await supabase
    .from("scores")
    .insert({
      landing_page_id: pageId,
      device,
      ...reportToScoreRow(result.report, testId),
      ran_by: user.id,
    })
    .select()
    .single();
  if (insertError) {
    return NextResponse.json({ state: "error", error: insertError.message });
  }
  return NextResponse.json({ state: "completed", score });
}
