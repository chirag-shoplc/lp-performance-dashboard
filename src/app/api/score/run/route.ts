import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { GTmetrixError, startTest, type Device } from "@/lib/gtmetrix";
import { detectShopifyTemplate } from "@/lib/shopify-template";

export const maxDuration = 30;

export type StartedJob =
  | { device: Device; testId: string }
  | { device: Device; error: string; retryable: boolean; fatal: boolean };

/**
 * Queues one GTmetrix test per requested device and returns their test ids
 * right away. The browser then polls /api/score/poll until each completes.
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

  // Refresh the page's Shopify template alongside the test.
  const templateRefresh = detectShopifyTemplate(page.url).then(
    async (detected) => {
      if (detected) {
        await supabase.from("landing_pages").update(detected).eq("id", page.id);
      }
    }
  );

  const jobs: StartedJob[] = [];
  let creditsLeft: number | null = null;
  for (const device of devices) {
    try {
      const started = await startTest(page.url, device);
      jobs.push({ device, testId: started.testId });
      creditsLeft = started.creditsLeft ?? creditsLeft;
    } catch (err) {
      const e =
        err instanceof GTmetrixError
          ? err
          : new GTmetrixError(String(err), 500, false, false);
      jobs.push({
        device,
        error: e.message,
        retryable: e.retryable,
        fatal: e.fatal,
      });
      if (e.fatal) break; // no point trying the other device
    }
  }

  await templateRefresh.catch(() => {});
  return NextResponse.json({ jobs, creditsLeft });
}
