export type Status = "active" | "inactive" | "aborted";
export type TemplateType = "page" | "product";
export type Device = "mobile" | "desktop";

export interface LandingPage {
  id: string;
  campaign_name: string | null;
  ad_set_name: string | null;
  product: string | null;
  theme: string | null;
  url: string;
  status: Status;
  account: string | null;
  manager: string | null;
  promo_code: string | null;
  lp_code: string | null;
  template_type: TemplateType | null;
  template_name: string | null;
  source: "sheet" | "manual";
  sheet_row_key: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  // From landing_pages_with_latest_scores view:
  mobile_performance_score?: number | null;
  mobile_structure_score?: number | null;
  mobile_grade?: string | null;
  mobile_ran_at?: string | null;
  desktop_performance_score?: number | null;
  desktop_structure_score?: number | null;
  desktop_grade?: string | null;
  desktop_ran_at?: string | null;
}

export interface ScoreRecord {
  id: string;
  landing_page_id: string;
  device: Device;
  performance_score: number | null;
  structure_score: number | null;
  grade: string | null;
  lcp_ms: number | null;
  cls: number | null;
  tbt_ms: number | null;
  fcp_ms: number | null;
  speed_index_ms: number | null;
  ran_at: string;
  ran_by: string | null;
  raw?: { provider?: string; report_url?: string | null } | null;
}
