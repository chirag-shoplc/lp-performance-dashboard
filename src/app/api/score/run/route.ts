import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runPageSpeed, type Device } from "@/lib/pagespeed";
import { detectShopifyTemplate } from "@/lib/shopify-template";

export const maxDuration = 60;

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const pageId: string | undefined = body.pageId;
  const devices: Device[] = Array.isArray(body.devices)
    ? body.devices.filter((d: string) => d === "mobile" || d === "desktop")
    : [];

  if (!pageId || !devices.length) {
    return NextResponse.json(
      { error: "pageId and at least one device ('mobile'|'desktop') required" },
      { status: 400 }
    );
  }

  const { data: page, error: pageError } = await supabase
    .from("landing_pages")
    .select("id, url")
    .eq("id", pageId)
    .single();
  if (pageError || !page) {
    return NextResponse.json({ error: "Page not found" }, { status: 404 });
  }

  // Refresh the page's Shopify template alongside its scores (runs while
  // PageSpeed works, so it adds no time).
  const templateRefresh = detectShopifyTemplate(page.url).then(
    async (detected) => {
      if (detected) {
        await supabase.from("landing_pages").update(detected).eq("id", page.id);
      }
    }
  );

  const results: Record<string, unknown> = {};
  const errors: Record<string, string> = {};

  // Sequential, not parallel: PSI rate-limits aggressively per-key, and
  // running both devices for one page back-to-back is plenty fast already.
  for (const device of devices) {
    try {
      const result = await runPageSpeed(page.url, device);
      const { data: inserted, error: insertError } = await supabase
        .from("scores")
        .insert({
          landing_page_id: page.id,
          device,
          performance_score: result.performanceScore,
          structure_score: result.structureScore,
          grade: result.grade,
          lcp_ms: result.metrics.lcp,
          cls: result.metrics.cls,
          tbt_ms: result.metrics.tbt,
          fcp_ms: result.metrics.fcp,
          speed_index_ms: result.metrics.si,
          ttfb_ms: result.metrics.ttfb,
          ran_by: user.id,
        })
        .select()
        .single();

      if (insertError) throw new Error(insertError.message);
      results[device] = inserted;
    } catch (err) {
      errors[device] = err instanceof Error ? err.message : "Score run failed";
    }
  }

  await templateRefresh.catch(() => {});
  return NextResponse.json({ results, errors });
}
