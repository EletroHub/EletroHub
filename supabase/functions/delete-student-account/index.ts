import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return json({ error: "Duhet të hysh si administrator." }, 401);

    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return json({ error: "Konfigurimi i sigurt i serverit mungon." }, 500);

    // This client and its service-role key exist only inside the Edge Function.
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: callerData, error: callerError } = await admin.auth.getUser(token);
    const caller = callerData?.user;
    if (callerError || !caller) return json({ error: "Sesioni nuk është i vlefshëm. Hyr përsëri." }, 401);
    if (caller.app_metadata?.role !== "admin") {
      return json({ error: "Nuk ke autorizim për të fshirë llogari." }, 403);
    }

    const payload = await req.json().catch(() => ({}));
    const userId = typeof payload.user_id === "string" ? payload.user_id : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
      return json({ error: "ID e studentit nuk është e vlefshme." }, 400);
    }
    if (userId === caller.id) return json({ error: "Nuk mund të fshish llogarinë me të cilën je futur." }, 403);

    const { data: targetData, error: targetError } = await admin.auth.admin.getUserById(userId);
    const target = targetData?.user;
    if (targetError || !target) return json({ error: "Llogaria nuk u gjet." }, 404);
    if (target.app_metadata?.role === "admin") {
      return json({ error: "Llogaritë e administratorëve nuk mund të fshihen nga kjo faqe." }, 403);
    }

    const { data: profile, error: profileError } = await admin
      .from("student_profiles").select("user_id").eq("user_id", userId).maybeSingle();
    if (profileError) throw profileError;
    if (!profile) return json({ error: "Nuk u gjet profili i këtij studenti." }, 404);

    const { data: conversations, error: conversationsError } = await admin
      .from("chat_conversations").select("id").eq("user_id", userId);
    if (conversationsError) throw conversationsError;
    const conversationIds = (conversations || []).map((row) => row.id);

    // Remove every message in the student's conversations (including admin replies),
    // plus any remaining messages authored by this account, before deleting auth.users.
    if (conversationIds.length) {
      const { error } = await admin.from("chat_messages").delete().in("conversation_id", conversationIds);
      if (error) throw error;
      const { error: notificationError } = await admin.from("admin_notifications")
        .delete().eq("event_type", "student_message").in("related_id", conversationIds);
      if (notificationError) throw notificationError;
    }
    const { error: senderMessagesError } = await admin.from("chat_messages").delete().eq("sender_id", userId);
    if (senderMessagesError) throw senderMessagesError;

    const { error: conversationsDeleteError } = await admin.from("chat_conversations").delete().eq("user_id", userId);
    if (conversationsDeleteError) throw conversationsDeleteError;

    const cleanup = await Promise.all([
      admin.from("student_registration_requests").delete().eq("auth_user_id", userId),
      admin.from("material_email_deliveries").delete().eq("user_id", userId),
      // sync_runs.started_by uses ON DELETE RESTRICT; preserve the run and clear its optional owner.
      admin.from("sync_runs").update({ started_by: null }).eq("started_by", userId),
    ]);
    const cleanupError = cleanup.find((result) => result.error)?.error;
    if (cleanupError) throw cleanupError;

    const { error: deleteUserError } = await admin.auth.admin.deleteUser(userId);
    if (deleteUserError) throw deleteUserError;

    return json({ success: true, deleted_user_id: userId });
  } catch (error) {
    console.error("delete-student-account failed:", error);
    return json({ error: error instanceof Error ? error.message : "Fshirja e llogarisë dështoi." }, 500);
  }
});
