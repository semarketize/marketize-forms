// Edge function: dispatch webhooks for a form submission.
// 🔒 SEGURANÇA [VULN-3]: NÃO confia em payload do cliente.
// Recebe apenas { submission_id } e re-busca tudo do banco usando service role.
// Sem isso, qualquer um podia disparar webhooks com dados arbitrários assinados
// com o secret real (Webhook Spoofing / Integrity Failure - CWE-345).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function sign(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// 🔒 SEGURANÇA [VULN-10]: SSRF guard — bloqueia hosts privados/loopback/IMDS.
// Mesmo com o CHECK no DB, validamos no edge para defesa em profundidade
// (URLs podem ter sido inseridas antes da migração, ou via service role).
function isSafeWebhookUrl(raw: string): boolean {
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return false;
  const h = u.hostname.toLowerCase();
  if (!h) return false;
  const blocked = [
    /^localhost$/, /^0\.0\.0\.0$/, /^127\./, /^10\./, /^192\.168\./,
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./, /^169\.254\./,
    /^100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\./,
    /^(fc|fd)[0-9a-f]{2}:/i, /^fe80:/i, /^::1$/, /^\[::1\]$/,
    /\.(local|internal|localhost)$/i, /^metadata\.google\.internal$/i,
  ];
  return !blocked.some((re) => re.test(h));
}

const json = (b: any, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for") || "";
  const ip = xff.split(",")[0]?.trim() || req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || "unknown";
  return ip.slice(0, 64);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    // 🔒 Auth gate: exige Bearer JWT válido (anon ou usuário autenticado).
    // Bloqueia chamadas diretas sem o token Supabase do projeto.
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.toLowerCase().startsWith("bearer ")) {
      return json({ error: "unauthorized" }, 401);
    }
    const token = authHeader.slice(7).trim();
    if (!token) return json({ error: "unauthorized" }, 401);

    const authClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
    );
    const { data: claimsData, error: claimsErr } = await authClient.auth.getClaims(token);
    if (claimsErr || !claimsData?.claims) {
      return json({ error: "unauthorized" }, 401);
    }

    const body = await req.json().catch(() => ({}));
    const submission_id = typeof body?.submission_id === "string" ? body.submission_id : null;
    // 🔒 Validação estrita de input (Lei 2 — schema restrito)
    if (!submission_id || !/^[0-9a-f-]{36}$/i.test(submission_id)) {
      return json({ error: "invalid_submission_id" }, 400);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // 🔒 Rate limit por IP: 30 dispatches/minuto e por submission: 3/hora
    const ip = clientIp(req);
    const { data: ipOk } = await supabase.rpc("check_rate_limit", {
      _key: `dispatch:ip:${ip}`, _max: 30, _window_seconds: 60,
    });
    if (ipOk === false) return json({ error: "rate_limit_exceeded" }, 429);
    const { data: subOk } = await supabase.rpc("check_rate_limit", {
      _key: `dispatch:sub:${submission_id}`, _max: 3, _window_seconds: 3600,
    });
    if (subOk === false) return json({ error: "rate_limit_exceeded" }, 429);

    // 🔒 Re-busca dados autoritativos do DB (Lei 1 — nunca confiar no cliente)
    const { data: sub } = await supabase
      .from("form_submissions")
      .select("id, form_id, score, completed_at")
      .eq("id", submission_id)
      .maybeSingle();
    if (!sub) return json({ error: "submission_not_found" }, 404);

    // 🔒 SEGURANÇA [VULN-3]: janela curta de disparo. Só aceitamos dispatch
    // até 5min após a submission ser criada — bloqueia atacante que descubra
    // submission_ids antigos e tente queimar/duplicar webhooks do dono.
    const ageMs = Date.now() - new Date(sub.completed_at).getTime();
    if (ageMs > 5 * 60 * 1000) {
      return json({ skipped: "submission_too_old" }, 200);
    }

    const [{ data: lead }, { data: ans }, { data: hooks }] = await Promise.all([
      supabase.from("leads").select("name, email, phone").eq("submission_id", sub.id).maybeSingle(),
      supabase.from("submission_answers").select("field_id, value").eq("submission_id", sub.id),
      supabase.from("webhooks").select("id, url, secret").eq("form_id", sub.form_id).eq("active", true),
    ]);

    // 🔒 ANTI-REPLAY: se já houve qualquer tentativa de entrega para esta
    // submission, ignora chamadas posteriores. Bloqueia abuso de quem conhece
    // o submission_id e tenta inundar webhooks downstream do dono.
    const hookIds = (hooks ?? []).map((h: any) => h.id);
    if (hookIds.length > 0) {
      const { count: priorCount } = await supabase
        .from("webhook_deliveries")
        .select("id", { count: "exact", head: true })
        .in("webhook_id", hookIds)
        .contains("payload", { submission_id: sub.id });
      if ((priorCount ?? 0) > 0) {
        return json({ skipped: "already_dispatched" }, 200);
      }
    }

    const answers: Record<string, unknown> = {};
    for (const a of ans ?? []) answers[(a as any).field_id] = (a as any).value;

    const payload = {
      event: "submission.created",
      form_id: sub.form_id,
      submission_id: sub.id,
      score: sub.score ?? 0,
      lead: { name: lead?.name ?? null, email: lead?.email ?? null, phone: lead?.phone ?? null },
      answers,
      timestamp: new Date().toISOString(),
    };
    const payloadStr = JSON.stringify(payload);

    const results = await Promise.allSettled((hooks ?? []).map(async (h: any) => {
      // 🔒 SEGURANÇA [VULN-10]: bloqueia SSRF antes do fetch
      if (!isSafeWebhookUrl(h.url)) {
        await supabase.from("webhook_deliveries").insert({
          webhook_id: h.id, status: 0, payload, response: "blocked_unsafe_url",
        });
        return { id: h.id, error: "blocked_unsafe_url" };
      }
      const signature = await sign(payloadStr, h.secret);
      try {
        // Timeout (10s) — evita hold-aberto contra hosts lentos
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 10_000);
        const res = await fetch(h.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Marketize-Signature": `sha256=${signature}`,
            "X-Marketize-Event": "submission.created",
          },
          body: payloadStr,
          signal: ctrl.signal,
          redirect: "manual", // 🔒 evita follow para IPs internos via 30x
        });
        clearTimeout(t);
        const text = await res.text();
        await supabase.from("webhook_deliveries").insert({
          webhook_id: h.id, status: res.status, payload, response: text.slice(0, 1000),
        });
        return { id: h.id, status: res.status };
      } catch (e: any) {
        await supabase.from("webhook_deliveries").insert({
          webhook_id: h.id, status: 0, payload, response: String(e?.message ?? e).slice(0, 200),
        });
        return { id: h.id, error: "delivery_failed" };
      }
    }));

    return json({ dispatched: results.length });
  } catch (e: any) {
    // 🔒 Lei 14 — não vazar stack/trace ao cliente
    console.error("dispatch-webhook error:", e);
    return json({ error: "internal_error" }, 500);
  }
});
