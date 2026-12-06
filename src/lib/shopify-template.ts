import type { TemplateType } from "@/lib/types";

export interface DetectedTemplate {
  template_type: TemplateType | null;
  template_name: string | null;
}

/**
 * Reads the Shopify template used to render a storefront URL from its <body>:
 *   class="... template-page ..."   → template_type "page"
 *   class="... template-product ..." → template_type "product"
 *   data-template="ai-cane"          → template_name "ai-cane"
 * A page on the default template renders an empty data-template; that is
 * stored as "default". Returns null when the page can't be fetched or its
 * body carries neither marker.
 */
export async function detectShopifyTemplate(
  url: string,
  timeoutMs = 10000
): Promise<DetectedTemplate | null> {
  let html: string;
  try {
    const res = await fetch(url, {
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 LP-Performance-Dashboard",
        Accept: "text/html",
      },
    });
    if (!res.ok) return null;
    html = await res.text();
  } catch {
    return null;
  }
  return parseBodyTemplate(html);
}

export function parseBodyTemplate(html: string): DetectedTemplate | null {
  const bodyTag = html.match(/<body\b[^>]*>/i)?.[0];
  if (!bodyTag) return null;

  const attr = (name: string) => {
    const m = bodyTag.match(
      new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i")
    );
    return m ? (m[1] ?? m[2] ?? m[3] ?? "").trim() : null;
  };

  const classes = (attr("class") ?? "").split(/\s+/);
  let template_type: TemplateType | null = null;
  if (classes.includes("template-page")) template_type = "page";
  else if (classes.includes("template-product")) template_type = "product";

  const rawName = attr("data-template");
  if (!template_type && rawName === null) return null;

  return {
    template_type,
    template_name: template_type ? rawName || "default" : rawName || null,
  };
}

/** "Page > ai-cane", "Product > default-calmi-style-pdp". */
export function formatTemplate(
  type: string | null | undefined,
  name: string | null | undefined
): string | null {
  if (!type && !name) return null;
  const label = type ? type.charAt(0).toUpperCase() + type.slice(1) : null;
  return [label, name].filter(Boolean).join(" > ");
}

/** Runs fn over items with at most `limit` in flight at once. */
export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i]);
      }
    }
  );
  await Promise.all(workers);
  return results;
}
