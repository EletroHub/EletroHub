import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-webhook-secret",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return Response.json({ error: "Supabase service configuration is missing." }, { status: 503, headers: corsHeaders });
  }

  try {
    const client = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: runtime, error: runtimeError } = await client.rpc("get_push_runtime_secrets");
    if (runtimeError || !runtime) throw runtimeError || new Error("Push secrets are unavailable.");
    if (req.headers.get("x-webhook-secret") !== runtime.webhook_secret) {
      return Response.json({ error: "Unauthorized" }, { status: 401, headers: corsHeaders });
    }
    const vapidPublicKey = runtime.vapid_public_key;
    const vapidPrivateKey = runtime.vapid_private_key;
    const event = await req.json();
    const target = event.event_type === "student_registration" ? "admin-registrations" : "admin-messages";
    const { data: rows, error } = await client
      .from("admin_push_subscriptions")
      .select("id,subscription");
    if (error) throw error;

    webpush.setVapidDetails("mailto:admin@webstudents.com", vapidPublicKey, vapidPrivateKey);
    const payload = JSON.stringify({
      title: event.title || "WebStudentor",
      body: event.body || "Ke një njoftim të ri.",
      target,
      conversationId: event.event_type === "student_message" ? event.related_id : null,
      tag: event.related_id || "webstudentor-new-event",
    });

    const results = await Promise.allSettled((rows || []).map(async (row) => {
      try {
        await webpush.sendNotification(row.subscription, payload);
        return { id: row.id, sent: true };
      } catch (err) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await client.from("admin_push_subscriptions").delete().eq("id", row.id);
        }
        throw err;
      }
    }));

    const sent = results.filter((r) => r.status === "fulfilled").length;
    return Response.json({ sent, attempted: results.length }, { headers: corsHeaders });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Push delivery failed." }, {
      status: 500,
      headers: corsHeaders,
    });
  }
});
