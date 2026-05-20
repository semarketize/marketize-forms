import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, x-client-info, apikey",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function clampNum(v: unknown, def: number, max: number): number {
  const n = typeof v === "number" ? v : parseInt(String(v ?? ""), 10);
  if (!Number.isFinite(n) || n <= 0) return def;
  return Math.min(Math.floor(n), max);
}

function maskName(full?: string | null, fallbackId?: string): string {
  const name = (full ?? "").trim();
  if (!name) return `Lead ${fallbackId?.slice(0, 6) ?? ""}`.trim();
  const parts = name.split(/\s+/);
  const first = parts[0];
  const initial = parts.length > 1 ? ` ${parts[parts.length - 1][0]}.` : "";
  return `${first}${initial}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const auth = req.headers.get("Authorization") || req.headers.get("authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    if (!token) {
      return new Response(JSON.stringify({ error: "missing_api_key" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const keyHash = await sha256Hex(token);
    const { data: keyRow, error: keyErr } = await supabase
      .from("external_api_keys")
      .select("id, user_id, revoked_at")
      .eq("key_hash", keyHash)
      .maybeSingle();

    if (keyErr || !keyRow || keyRow.revoked_at) {
      return new Response(JSON.stringify({ error: "invalid_api_key" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userId: string = keyRow.user_id;

    // 🔒 Rate limit: 60 req/min por API key e 120/min por IP
    const xff = req.headers.get("x-forwarded-for") || "";
    const ip = (xff.split(",")[0]?.trim() || req.headers.get("cf-connecting-ip") || "unknown").slice(0, 64);
    const { data: rlKey } = await supabase.rpc("check_rate_limit", {
      _key: `app-context:key:${keyRow.id}`, _max: 60, _window_seconds: 60,
    });
    if (rlKey === false) {
      return new Response(JSON.stringify({ error: "rate_limit_exceeded" }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: rlIp } = await supabase.rpc("check_rate_limit", {
      _key: `app-context:ip:${ip}`, _max: 120, _window_seconds: 60,
    });
    if (rlIp === false) {
      return new Response(JSON.stringify({ error: "rate_limit_exceeded" }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // params from body or querystring
    let params: Record<string, unknown> = {};
    const url = new URL(req.url);
    url.searchParams.forEach((v, k) => (params[k] = v));
    if (req.method === "POST") {
      try {
        const body = await req.json();
        if (body && typeof body === "object") params = { ...params, ...body };
      } catch { /* ignore */ }
    }

    const windowDays = clampNum(params.window_days, 90, 365);
    const maxCustomers = clampNum(params.max_customers, 1000, 5000);
    const maxActivities = clampNum(params.max_activities, 5000, 20000);
    const topProducts = clampNum(params.top_products, 20, 50);

    const since = new Date(Date.now() - windowDays * 86400_000).toISOString();

    // update last_used_at in background
    EdgeRuntime.waitUntil?.(
      supabase.from("external_api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", keyRow.id),
    );

    // Forms
    const { data: forms = [] } = await supabase
      .from("forms")
      .select("id, title, status, submissions_count, created_at")
      .eq("owner_id", userId);

    const formIds = forms.map((f: any) => f.id);
    const formsActive = forms.filter((f: any) => f.status === "published").length;

    // Submissions in window
    const { data: submissions = [] } = formIds.length
      ? await supabase
          .from("form_submissions")
          .select("id, form_id, completed_at, metadata")
          .in("form_id", formIds)
          .gte("completed_at", since)
      : { data: [] as any[] };

    // Leads (all + windowed)
    const { data: allLeads = [] } = await supabase
      .from("leads")
      .select("id, form_id, name, stage, tags, created_at, updated_at, submission_id")
      .eq("owner_id", userId);

    const leadsInWindow = allLeads.filter((l: any) => l.created_at >= since);
    const leadsByStatus: Record<string, number> = {};
    for (const l of allLeads) {
      const s = l.stage || "new";
      leadsByStatus[s] = (leadsByStatus[s] || 0) + 1;
    }

    // Lead activities in window
    const leadIds = allLeads.map((l: any) => l.id);
    const { data: activities = [] } = leadIds.length
      ? await supabase
          .from("lead_activities")
          .select("id, lead_id, type, created_at")
          .in("lead_id", leadIds)
          .gte("created_at", since)
      : { data: [] as any[] };

    // conversion rate avg = leads / submissions per form
    let conversionAvg = 0;
    if (forms.length) {
      const subsByForm: Record<string, number> = {};
      for (const s of submissions) subsByForm[s.form_id] = (subsByForm[s.form_id] || 0) + 1;
      const leadsByForm: Record<string, number> = {};
      for (const l of leadsInWindow) if (l.form_id) leadsByForm[l.form_id] = (leadsByForm[l.form_id] || 0) + 1;
      const rates: number[] = [];
      for (const f of forms) {
        const s = subsByForm[f.id] || 0;
        if (s > 0) rates.push((leadsByForm[f.id] || 0) / s);
      }
      conversionAvg = rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : 0;
    }

    const summary = {
      forms_count: forms.length,
      forms_active: formsActive,
      submissions_in_window: submissions.length,
      leads_in_window: leadsInWindow.length,
      leads_total: allLeads.length,
      leads_by_status: leadsByStatus,
      conversion_rate_avg: Number(conversionAvg.toFixed(4)),
    };

    // Customers
    const subsByLead: Record<string, { last: string; count: number; lastForm?: string }> = {};
    for (const s of submissions) {
      // find lead via submission_id
      const lead = allLeads.find((l: any) => l.submission_id === s.id);
      if (!lead) continue;
      const cur = subsByLead[lead.id] || { last: "", count: 0 };
      cur.count++;
      if (s.completed_at > cur.last) { cur.last = s.completed_at; cur.lastForm = s.form_id; }
      subsByLead[lead.id] = cur;
    }
    const actsByLead: Record<string, { last: string; count: number }> = {};
    for (const a of activities) {
      const cur = actsByLead[a.lead_id] || { last: "", count: 0 };
      cur.count++;
      if (a.created_at > cur.last) cur.last = a.created_at;
      actsByLead[a.lead_id] = cur;
    }

    const eligibleLeads = allLeads.filter((l: any) =>
      l.created_at >= since || subsByLead[l.id] || actsByLead[l.id]
    );

    const customers = eligibleLeads.slice(0, maxCustomers).map((l: any) => {
      const sub = subsByLead[l.id];
      const act = actsByLead[l.id];
      const lastSeen = [l.updated_at, sub?.last, act?.last].filter(Boolean).sort().pop();
      return {
        external_id: l.id,
        display_name: maskName(l.name, l.id),
        first_seen_at: l.created_at,
        last_seen_at: lastSeen || l.created_at,
        lifetime_value: 0,
        interactions_count: (sub?.count || 0) + (act?.count || 0),
        tags: l.tags || [],
        status: l.stage || "active",
        metadata: { form_id: sub?.lastForm || l.form_id || null },
      };
    });

    // Recent activity
    const subsLeadIndex: Record<string, string> = {};
    for (const l of allLeads) if (l.submission_id) subsLeadIndex[l.submission_id] = l.id;

    const recent: Array<any> = [];
    for (const s of submissions) {
      recent.push({
        activity_type: "form_submit",
        occurred_at: s.completed_at,
        external_id: subsLeadIndex[s.id] || null,
        payload: { form_id: s.form_id, submission_id: s.id },
        dedupe_id: `forms_pro:submission:${s.id}`,
      });
    }
    for (const a of activities) {
      recent.push({
        activity_type: "lead_activity",
        occurred_at: a.created_at,
        external_id: a.lead_id,
        payload: { type: a.type },
        dedupe_id: `forms_pro:lead_activity:${a.id}`,
      });
    }
    recent.sort((a, b) => (a.occurred_at < b.occurred_at ? 1 : -1));
    const recent_activity = recent.slice(0, maxActivities);

    // Products = forms
    const subsByForm: Record<string, { count: number; last: string; buyers: Set<string> }> = {};
    for (const s of submissions) {
      const cur = subsByForm[s.form_id] || { count: 0, last: "", buyers: new Set() };
      cur.count++;
      if (s.completed_at > cur.last) cur.last = s.completed_at;
      const lid = subsLeadIndex[s.id];
      if (lid) cur.buyers.add(lid);
      subsByForm[s.form_id] = cur;
    }

    const productsAll = forms
      .map((f: any) => {
        const agg = subsByForm[f.id];
        return {
          external_id: f.id,
          name: f.title,
          orders_count: agg?.count || 0,
          revenue: 0,
          unique_buyers: agg?.buyers.size || 0,
          last_order_at: agg?.last || null,
          metadata: { status: f.status },
        };
      })
      .sort((a, b) => b.orders_count - a.orders_count);

    const top = productsAll.slice(0, topProducts);
    const rest = productsAll.slice(topProducts);
    const products = [...top];
    if (rest.length) {
      products.push({
        external_id: "other",
        name: "Outros formulários",
        orders_count: rest.reduce((s, p) => s + p.orders_count, 0),
        revenue: 0,
        unique_buyers: rest.reduce((s, p) => s + p.unique_buyers, 0),
        last_order_at: rest.map((p) => p.last_order_at).filter(Boolean).sort().pop() || null,
        metadata: { is_other: true, count: rest.length },
      } as any);
    }

    return new Response(
      JSON.stringify({ app: "forms_pro", summary, customers, recent_activity, products }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    // 🔒 INFO_LEAKAGE: keep details server-side only
    console.error("app-context error:", e);
    return new Response(JSON.stringify({ error: "internal_error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
