import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: cors });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return new Response(JSON.stringify({ error: "Supabase is not configured" }), { status: 503, headers: cors });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: cors });
  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return new Response(JSON.stringify({ error: "Invalid student session" }), { status: 401, headers: cors });

  let body: { token?: string; subscription?: Record<string, unknown>; platform?: string };
  try { body = await req.json(); } catch { return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400, headers: cors }); }
  const platform = body.platform === "web" ? "web" : body.platform === "ios" ? "ios" : "android";
  const token = platform === "web"
    ? "webpush:" + JSON.stringify(body.subscription || {})
    : (body.token || "").trim();
  if (!token || token.length < 30 || token.length > 16384) return new Response(JSON.stringify({ error: "Invalid push subscription" }), { status: 400, headers: cors });
  if (platform === "web") {
    const sub = body.subscription as any;
    if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) return new Response(JSON.stringify({ error: "Invalid Web Push subscription" }), { status: 400, headers: cors });
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const now = new Date().toISOString();
  const { error } = await admin.from("student_push_subscriptions").upsert({
    user_id: user.id, token, platform, updated_at: now,
  }, { onConflict: "token" });
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: cors });
  const { error: deviceError } = await admin.from("student_push_device_status").upsert({
    user_id: user.id,
    platform,
    last_registered_at: now,
    updated_at: now,
  }, { onConflict: "user_id" });
  if (deviceError) return new Response(JSON.stringify({ error: deviceError.message }), { status: 500, headers: cors });
  return new Response(JSON.stringify({ ok: true, platform }), { status: 200, headers: cors });
});
