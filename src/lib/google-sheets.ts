import { google } from "googleapis";
import crypto from "node:crypto";

export interface SheetLandingPage {
  campaign_name: string | null;
  ad_set_name: string | null;
  product: string | null;
  theme: string | null;
  url: string;
  status: "active" | "inactive" | "aborted";
  account: string | null;
  manager: string | null;
  promo_code: string | null;
  lp_code: string | null;
  source: "sheet";
  sheet_row_key: string;
}

const SHEET_TAB = process.env.GOOGLE_SHEET_TAB_NAME || "Lp Links & Promos";

// Column order in the "Lp Links & Promos" tab (0-indexed):
// A: Campaign Name | B: Ad Set Name | C: LP Product | D: Theme | E: Landing
// Pages (URL) | F: Status | G: Account | H: Manager | I: Promocodes | J: LP Code
const COL = {
  campaign: 0,
  adSet: 1,
  product: 2,
  theme: 3,
  url: 4,
  status: 5,
  account: 6,
  manager: 7,
  promoCode: 8,
  lpCode: 9,
};

function clean(v: unknown): string | null {
  const s = (v ?? "").toString().trim();
  if (!s || s === "-") return null;
  return s;
}

function normalizeStatus(v: unknown): "active" | "inactive" | "aborted" | null {
  const s = (v ?? "").toString().trim().toLowerCase();
  if (s === "active") return "active";
  if (s === "inactive") return "inactive";
  if (s === "aborted") return "aborted";
  return null;
}

function rowKey(parts: (string | null)[]) {
  return crypto
    .createHash("sha1")
    .update(parts.map((p) => (p ?? "").toLowerCase().trim()).join("|"))
    .digest("hex");
}

function getAuth() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
  if (!email || !rawKey) {
    throw new Error(
      "Missing GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY env vars."
    );
  }
  // Vercel env vars store the key with literal \n escapes — unescape them.
  const privateKey = rawKey.replace(/\\n/g, "\n");

  return new google.auth.JWT({
    email,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
  });
}

/**
 * Fetches every row from the "Lp Links & Promos" tab and returns only the
 * Active, URL-bearing rows, ready to upsert into landing_pages.
 */
export async function fetchActiveLandingPagesFromSheet(): Promise<
  SheetLandingPage[]
> {
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!spreadsheetId) {
    throw new Error("Missing GOOGLE_SHEET_ID env var.");
  }

  const auth = getAuth();
  const sheets = google.sheets({ version: "v4", auth });

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `'${SHEET_TAB}'!A2:J`, // skip header row
  });

  const rows = res.data.values ?? [];
  const results: SheetLandingPage[] = [];

  for (const row of rows) {
    const status = normalizeStatus(row[COL.status]);
    const url = clean(row[COL.url]);

    if (status !== "active") continue;
    if (!url || !/^https?:\/\//i.test(url)) continue;

    const campaign_name = clean(row[COL.campaign]);
    const ad_set_name = clean(row[COL.adSet]);
    const product = clean(row[COL.product]);
    const theme = clean(row[COL.theme]);
    const account = clean(row[COL.account]);
    const manager = clean(row[COL.manager]);
    const promo_code = clean(row[COL.promoCode]);
    const lp_code = clean(row[COL.lpCode]);

    results.push({
      campaign_name,
      ad_set_name,
      product,
      theme,
      url,
      status: "active",
      account,
      manager,
      promo_code,
      lp_code,
      source: "sheet",
      sheet_row_key: rowKey([campaign_name, ad_set_name, url]),
    });
  }

  return results;
}
