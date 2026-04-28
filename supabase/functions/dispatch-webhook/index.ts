// Edge function: dispatch webhooks for a form submission
// Sends signed payloads to all active webhooks for the form.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// HMAC-SHA256 sign
async function sign(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const body = await req.json();
    const { form_id, submission_id, answers, score, name, email, phone } = body;
    if (!form_id || !submission_id) {
      return new Response(JSON.stringify({ error: "form_id and submission_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const headers = { "apikey": SERVICE_KEY, "Authorization": `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" };

    // Fetch active webhooks for the form
    const hooksRes = await fetch(`${SUPABASE_URL}/rest/v1/webhooks?form_id=eq.${form_id}&active=eq.true&select=*`, { headers });
    const hooks = await hooksRes.json();

    const payload = {
      event: "submission.created",
      form_id, submission_id, score,
      lead: { name, email, phone },
      answers,
      timestamp: new Date().toISOString(),
    };
    const payloadStr = JSON.stringify(payload);

    const results = await Promise.allSettled(hooks.map(async (h: any) => {
      const signature = await sign(payloadStr, h.secret);
      try {
        const res = await fetch(h.url, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Marketize-Signature": `sha256=${signature}`, "X-Marketize-Event": "submission.created" },
          body: payloadStr,
        });
        const text = await res.text();
        await fetch(`${SUPABASE_URL}/rest/v1/webhook_deliveries`, {
          method: "POST", headers,
          body: JSON.stringify({ webhook_id: h.id, status: res.status, payload, response: text.slice(0, 1000) }),
        });
        return { id: h.id, status: res.status };
      } catch (e: any) {
        await fetch(`${SUPABASE_URL}/rest/v1/webhook_deliveries`, {
          method: "POST", headers,
          body: JSON.stringify({ webhook_id: h.id, status: 0, payload, response: String(e.message || e).slice(0, 1000) }),
        });
        return { id: h.id, error: String(e) };
      }
    }));

    return new Response(JSON.stringify({ dispatched: results.length, results: results.map((r) => r.status === "fulfilled" ? r.value : r.reason) }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: String(e.message || e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
