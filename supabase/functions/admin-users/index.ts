import { createClient } from "jsr:@supabase/supabase-js@2";

// 🔒 SEGURANÇA [VULN-2]: CORS allowlist estrita — endpoint admin não deve
// aceitar Origin: *. Defesa em profundidade contra abuso cross-origin.
const ALLOWED_ORIGINS = new Set([
  "https://forms.semarketize.com",
  "https://marketize-forms.lovable.app",
  "http://localhost:5173",
  "http://localhost:8080",
]);
function corsFor(req: Request) {
  const origin = req.headers.get("Origin") ?? "";
  const allow = ALLOWED_ORIGINS.has(origin) ? origin : "";
  return {
    "Access-Control-Allow-Origin": allow,
    "Vary": "Origin",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  };
}

const json = (body: unknown, status = 200, corsHeaders: Record<string,string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  const corsHeaders = corsFor(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
  const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

  const userClient = createClient(SUPABASE_URL, ANON, {
    global: { headers: { Authorization: authHeader } },
  });
  const token = authHeader.replace("Bearer ", "");
  const { data: claimsData, error: claimsErr } = await userClient.auth.getClaims(token);
  if (claimsErr || !claimsData?.claims) return json({ error: "Unauthorized" }, 401);
  const callerId = claimsData.claims.sub as string;

  const admin = createClient(SUPABASE_URL, SERVICE);

  // 🔒 Rate limit por user (60/min) e por IP (120/min)
  const xff = req.headers.get("x-forwarded-for") || "";
  const ip = (xff.split(",")[0]?.trim() || req.headers.get("cf-connecting-ip") || "unknown").slice(0, 64);
  const { data: rlUser } = await admin.rpc("check_rate_limit", {
    _key: `admin-users:user:${callerId}`, _max: 60, _window_seconds: 60,
  });
  if (rlUser === false) return json({ error: "rate_limit_exceeded" }, 429);
  const { data: rlIp } = await admin.rpc("check_rate_limit", {
    _key: `admin-users:ip:${ip}`, _max: 120, _window_seconds: 60,
  });
  if (rlIp === false) return json({ error: "rate_limit_exceeded" }, 429);

  // Verify caller is super_admin
  const { data: roleRow } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", callerId)
    .eq("role", "super_admin")
    .maybeSingle();
  if (!roleRow) return json({ error: "Forbidden" }, 403);

  const url = new URL(req.url);
  // path like /admin-users or /admin-users/<id>
  const parts = url.pathname.split("/").filter(Boolean);
  const last = parts.length > 1 ? parts[parts.length - 1] : null;
  // 🔒 Identidade alvo deve ser UUID — bloqueia path traversal / fuzzing
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const targetId = last && UUID_RE.test(last) ? last : null;
  const isCollection = !last || last === "admin-users";
  if (!isCollection && !targetId) return json({ error: "invalid user id" }, 400);

  try {
    if (req.method === "GET" && isCollection) {
      const { data: usersList, error } = await admin.auth.admin.listUsers({ perPage: 200 });
      if (error) throw error;
      const ids = usersList.users.map((u) => u.id);
      const [{ data: profiles }, { data: rolesData }] = await Promise.all([
        admin.from("profiles").select("id, full_name, company").in("id", ids),
        admin.from("user_roles").select("user_id, role").in("user_id", ids),
      ]);
      const profileMap = new Map((profiles ?? []).map((p: any) => [p.id, p]));
      const rolesMap = new Map<string, string[]>();
      (rolesData ?? []).forEach((r: any) => {
        const arr = rolesMap.get(r.user_id) ?? [];
        arr.push(r.role);
        rolesMap.set(r.user_id, arr);
      });
      const result = usersList.users.map((u) => ({
        id: u.id,
        email: u.email,
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at,
        full_name: profileMap.get(u.id)?.full_name ?? null,
        company: profileMap.get(u.id)?.company ?? null,
        roles: rolesMap.get(u.id) ?? ["member"],
      }));
      return json({ users: result });
    }

    if (req.method === "POST" && isCollection) {
      const body = await req.json();
      const { email, password, full_name, role } = body ?? {};
      if (!email || !password) return json({ error: "email and password required" }, 400);
      const { data: created, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: full_name ?? "" },
      });
      if (error) throw error;
      const newId = created.user!.id;
      // Trigger handle_new_user already inserts member role + profile.
      if (role && role !== "member") {
        await admin.from("user_roles").insert({ user_id: newId, role });
      }
      if (full_name) {
        await admin.from("profiles").update({ full_name }).eq("id", newId);
      }
      return json({ id: newId });
    }

    if (!targetId || isCollection) return json({ error: "Not found" }, 404);

    if (req.method === "PATCH") {
      const body = await req.json();
      const { password, role, full_name } = body ?? {};

      // 🔒 SEGURANÇA [VULN-7]: bloqueia QUALQUER mutação em super_admin alvo
      // (inclusive password reset), antes de aplicar qualquer mudança.
      const { data: existingRoles } = await admin
        .from("user_roles")
        .select("role")
        .eq("user_id", targetId);
      const targetIsSuper = (existingRoles ?? []).some((r: any) => r.role === "super_admin");
      if (targetIsSuper && targetId !== callerId) {
        return json({ error: "Cannot modify another super admin" }, 403);
      }

      if (password) {
        if (typeof password !== "string" || password.length < 8 || password.length > 100) {
          return json({ error: "password must be 8-100 chars" }, 400);
        }
        const { error } = await admin.auth.admin.updateUserById(targetId, { password });
        if (error) throw error;
      }
      if (full_name !== undefined) {
        await admin.from("profiles").update({ full_name: String(full_name).slice(0, 200) }).eq("id", targetId);
      }
      if (role) {
        if (targetIsSuper) return json({ error: "Cannot change super admin role" }, 400);
        if (!["admin", "member"].includes(role)) return json({ error: "invalid role" }, 400);
        await admin.from("user_roles").delete().eq("user_id", targetId);
        await admin.from("user_roles").insert({ user_id: targetId, role });
      }
      return json({ ok: true });
    }

    if (req.method === "DELETE") {
      if (targetId === callerId) return json({ error: "Cannot delete yourself" }, 400);
      const { data: existing } = await admin
        .from("user_roles")
        .select("role")
        .eq("user_id", targetId);
      const hasSuper = (existing ?? []).some((r: any) => r.role === "super_admin");
      if (hasSuper) return json({ error: "Cannot delete super admin" }, 400);
      const { error } = await admin.auth.admin.deleteUser(targetId);
      if (error) throw error;
      return json({ ok: true });
    }

    return json({ error: "Method not allowed" }, 405);
  } catch (e: any) {
    console.error("admin-users error:", e);
    return json({ error: e.message ?? "Internal error" }, 500);
  }
});
