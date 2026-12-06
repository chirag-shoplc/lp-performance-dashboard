import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const EDITABLE_FIELDS = [
  "campaign_name",
  "ad_set_name",
  "product",
  "theme",
  "url",
  "status",
  "account",
  "manager",
  "promo_code",
  "lp_code",
  "template_type",
  "template_name",
  "notes",
] as const;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: page, error: pageError } = await supabase
    .from("landing_pages")
    .select("*")
    .eq("id", id)
    .single();
  if (pageError) {
    return NextResponse.json({ error: pageError.message }, { status: 404 });
  }

  const { data: scores, error: scoresError } = await supabase
    .from("scores")
    .select("*")
    .eq("landing_page_id", id)
    .order("ran_at", { ascending: false })
    .limit(50);
  if (scoresError) {
    return NextResponse.json({ error: scoresError.message }, { status: 500 });
  }

  return NextResponse.json({ page, scores });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const update: Record<string, unknown> = {};
  for (const field of EDITABLE_FIELDS) {
    if (field in body) update[field] = body[field] || null;
  }

  const { data, error } = await supabase
    .from("landing_pages")
    .update(update)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ page: data });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { error } = await supabase.from("landing_pages").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
