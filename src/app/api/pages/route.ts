import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { detectShopifyTemplate } from "@/lib/shopify-template";

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const product = searchParams.get("product");
  const search = searchParams.get("q");

  let query = supabase
    .from("landing_pages_with_latest_scores")
    .select("*")
    .order("updated_at", { ascending: false });

  if (status) query = query.eq("status", status);
  if (product) query = query.eq("product", product);
  if (search) {
    query = query.or(
      `campaign_name.ilike.%${search}%,ad_set_name.ilike.%${search}%,product.ilike.%${search}%,theme.ilike.%${search}%,template_name.ilike.%${search}%,url.ilike.%${search}%`
    );
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ pages: data });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  if (!body.url || typeof body.url !== "string") {
    return NextResponse.json({ error: "URL is required" }, { status: 400 });
  }

  // Fill the Shopify template from the live page unless one was entered.
  const detected =
    body.template_type || body.template_name
      ? null
      : await detectShopifyTemplate(body.url);

  const { data, error } = await supabase
    .from("landing_pages")
    .insert({
      campaign_name: body.campaign_name || null,
      ad_set_name: body.ad_set_name || null,
      product: body.product || null,
      theme: body.theme || null,
      url: body.url,
      status: body.status || "active",
      account: body.account || null,
      manager: body.manager || null,
      promo_code: body.promo_code || null,
      lp_code: body.lp_code || null,
      template_type: body.template_type || detected?.template_type || null,
      template_name: body.template_name || detected?.template_name || null,
      notes: body.notes || null,
      source: "manual",
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ page: data }, { status: 201 });
}
