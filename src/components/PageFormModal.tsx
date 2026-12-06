"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import type { LandingPage } from "@/lib/types";

const FIELD_CLASS =
  "w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/20 transition";
const LABEL_CLASS = "block text-xs font-medium text-slate-400 mb-1.5";

type PageFormModalProps = {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  initial?: Partial<LandingPage> & { id?: string };
};

// The form is mounted only while the modal is open, so every open starts
// from the page's current data (a form kept mounted would hold on to the
// values from the first render — e.g. empty fields, or a previously edited page).
export function PageFormModal(props: PageFormModalProps) {
  if (!props.open) return null;
  return <PageForm key={props.initial?.id ?? "new"} {...props} />;
}

function PageForm({ open, onClose, onSaved, initial }: PageFormModalProps) {
  const isEdit = Boolean(initial?.id);
  const [form, setForm] = useState({
    campaign_name: initial?.campaign_name || "",
    ad_set_name: initial?.ad_set_name || "",
    product: initial?.product || "",
    theme: initial?.theme || "",
    url: initial?.url || "",
    status: initial?.status || "active",
    account: initial?.account || "",
    manager: initial?.manager || "",
    promo_code: initial?.promo_code || "",
    lp_code: initial?.lp_code || "",
    template_type: initial?.template_type || "",
    template_name: initial?.template_name || "",
    notes: initial?.notes || "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.url.trim()) {
      setError("URL is required");
      return;
    }
    setSaving(true);
    setError(null);

    const res = await fetch(
      isEdit ? `/api/pages/${initial!.id}` : "/api/pages",
      {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      }
    );

    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Save failed");
      return;
    }

    onSaved();
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit landing page" : "Add landing page"}
      wide
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label className={LABEL_CLASS}>Landing page URL *</label>
          <input
            className={FIELD_CLASS}
            value={form.url}
            onChange={(e) => set("url", e.target.value)}
            placeholder="https://www.shoplc.com/pages/..."
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLASS}>Campaign name</label>
            <input
              className={FIELD_CLASS}
              value={form.campaign_name}
              onChange={(e) => set("campaign_name", e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Ad set name</label>
            <input
              className={FIELD_CLASS}
              value={form.ad_set_name}
              onChange={(e) => set("ad_set_name", e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Product</label>
            <input
              className={FIELD_CLASS}
              value={form.product}
              onChange={(e) => set("product", e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Theme</label>
            <input
              className={FIELD_CLASS}
              value={form.theme}
              onChange={(e) => set("theme", e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Status</label>
            <select
              className={FIELD_CLASS}
              value={form.status}
              onChange={(e) => set("status", e.target.value)}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="aborted">Aborted</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>Account</label>
            <input
              className={FIELD_CLASS}
              value={form.account}
              onChange={(e) => set("account", e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Manager</label>
            <input
              className={FIELD_CLASS}
              value={form.manager}
              onChange={(e) => set("manager", e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Promo code</label>
            <input
              className={FIELD_CLASS}
              value={form.promo_code}
              onChange={(e) => set("promo_code", e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>LP code</label>
            <input
              className={FIELD_CLASS}
              value={form.lp_code}
              onChange={(e) => set("lp_code", e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Template type</label>
            <select
              className={FIELD_CLASS}
              value={form.template_type}
              onChange={(e) => set("template_type", e.target.value)}
            >
              <option value="">—</option>
              <option value="page">Page template</option>
              <option value="product">Product template</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS}>
              Template name{" "}
              <span className="text-slate-600">
                (leave blank to auto-detect from the page, e.g. ai-cane)
              </span>
            </label>
            <input
              className={FIELD_CLASS}
              value={form.template_name}
              onChange={(e) => set("template_name", e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS}>Notes</label>
            <textarea
              className={FIELD_CLASS}
              rows={2}
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
            />
          </div>
        </div>

        {error && (
          <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" loading={saving}>
            {isEdit ? "Save changes" : "Add page"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
