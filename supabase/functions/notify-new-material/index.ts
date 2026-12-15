import { createClient } from "npm:@supabase/supabase-js@2";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type, x-webhook-secret","Content-Type":"application/json"};
function esc(v:unknown){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] as string));}

function b64url(input: Uint8Array | string) {
 const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
 let binary = ""; for (const b of bytes) binary += String.fromCharCode(b);
 return btoa(binary).replace(/=/g, "").replace(/\\+/g, "-").replace(/\\//g, "_");
}
function pemToBytes(pem: string) {
 const body = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\\s/g, "");
 const raw = atob(body); return Uint8Array.from(raw, c => c.charCodeAt(0));
}
async function firebaseAccessToken(sa: any) {
 const now = Math.floor(Date.now() / 1000);
 const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
 const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
 const unsigned = header + "." + claim;
 const key = await crypto.subtle.importKey("pkcs8", pemToBytes(sa.private_key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
 const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned)));
 const assertion = unsigned + "." + b64url(signature);
 const response = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
 const data = await response.json(); if (!response.ok || !data.access_token) throw new Error(data.error_description || data.error || "Firebase OAuth failed");
 return data.access_token as string;
}
\nDeno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return new Response("Method not allowed",{status:405,headers:cors});
 const brevoKey=Deno.env.get("BREVO_API_KEY"),from=Deno.env.get("EMAIL_FROM"),url=Deno.env.get("SUPABASE_URL");
 let serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!serviceKey){try{serviceKey=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")??"{}").default}catch{}}
 if(!brevoKey||!from||!url||!serviceKey)return new Response(JSON.stringify({error:"Email service is not configured"}),{status:503,headers:cors});
 const admin=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:expected,error:secretError}=await admin.rpc("get_material_email_webhook_secret");
 if(secretError||!expected)return new Response(JSON.stringify({error:"Material email webhook secret is unavailable"}),{status:503,headers:cors});
 if(req.headers.get("x-webhook-secret")!==expected)return new Response(JSON.stringify({error:"Unauthorized"}),{status:401,headers:cors});
 let payload:any;try{payload=await req.json()}catch{return new Response(JSON.stringify({error:"Invalid JSON"}),{status:400,headers:cors})}
 const m=payload?.record;if(!m?.id||m.is_published!==true)return new Response(JSON.stringify({skipped:true}),{headers:cors});
 const {data:subject,error:se}=await admin.from("study_subjects").select("name,branch,study_year").eq("id",m.subject_id).maybeSingle();
 if(se||!subject)return new Response(JSON.stringify({error:se?.message??"Subject not found"}),{status:404,headers:cors});
 const {data:profiles,error:pe}=await admin.from("student_profiles").select("user_id,email_notifications").eq("email_notifications",true).eq("branch",subject.branch).eq("study_year",subject.study_year);
 if(pe)return new Response(JSON.stringify({error:pe.message}),{status:500,headers:cors});
 const subjectName=subject.name??"Material i ri";let sent=0,skipped=0,failed=0;
 for(const p of profiles??[]){
  const {data:old}=await admin.from("material_email_deliveries").select("id,status").eq("material_id",m.id).eq("user_id",p.user_id).maybeSingle();
  if(old?.status==="sent"){skipped++;continue}
  const {data:userData,error:ue}=await admin.auth.admin.getUserById(p.user_id);const email=userData?.user?.email;
  if(ue||!email){failed++;continue}
  const {data:delivery,error:de}=await admin.from("material_email_deliveries").upsert({material_id:m.id,user_id:p.user_id,status:"pending"},{onConflict:"material_id,user_id"}).select("id").single();
  if(de||!delivery){failed++;continue}
  const materialUrl=m.file_url||"https://vectorbaseforstudents.netlify.app/";
  const kind=m.material_type==="exam"?"tezë provimi":m.material_type==="seminar"?"seminar":"leksion";
  const html=`<!doctype html><html><body style="margin:0;background:#f4f6f2;padding:32px;font-family:Arial,sans-serif;color:#172018"><div style="max-width:560px;margin:auto;background:#fff;border-radius:14px;padding:30px"><p style="color:#52743d;font-size:12px;letter-spacing:2px;font-weight:bold">VECTORBASE FOR ENGINEERING</p><h1 style="font-size:24px">Material i ri është publikuar!</h1><p>Një ${esc(kind)} i ri është shtuar për degën ${esc(subject.branch)}, viti ${esc(subject.study_year)}.</p><div style="padding:18px;background:#f2f5ef;border-radius:10px"><p style="margin:0 0 8px;color:#64705f;font-size:12px">LËNDA</p><h2 style="margin:0 0 12px;font-size:19px">${esc(subjectName)}</h2><p style="margin:0">${esc(m.title)}</p></div><p style="margin:25px 0"><a href="${esc(materialUrl)}" style="display:inline-block;background:#b7d68b;color:#14200d;text-decoration:none;padding:13px 20px;border-radius:7px;font-weight:bold">Hap materialin</a></p><p style="font-size:12px;color:#778078">Po e merr këtë email sepse ke llogari në Vectorbase for Engineering dhe njoftimet me email janë aktive.</p></div></body></html>`;
  try{const r=await fetch("https://api.brevo.com/v3/smtp/email",{method:"POST",headers:{"api-key":brevoKey,"Content-Type":"application/json"},body:JSON.stringify({sender:{name:"Vectorbase for Engineering",email:from},to:[{email}],subject:`Vectorbase: ${kind} i ri në ${subjectName}`,htmlContent:html})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d?.message||d?.error||String(r.status));await admin.from("material_email_deliveries").update({status:"sent",provider_id:d.id??null,sent_at:new Date().toISOString(),error_message:null}).eq("id",delivery.id);sent++}catch(e){await admin.from("material_email_deliveries").update({status:"failed",error_message:e instanceof Error?e.message:"Email failed"}).eq("id",delivery.id);failed++}
 }

 let pushSent = 0, pushFailed = 0, pushSkipped = 0;
 try {
  const { data: pushProfiles, error: ppe } = await admin.from("student_profiles").select("user_id").eq("branch", subject.branch).eq("study_year", subject.study_year);
  if (ppe) throw ppe;
  const userIds = (pushProfiles ?? []).map((p: any) => p.user_id).filter(Boolean);
  if (userIds.length) {
   const { data: subscriptions, error: te } = await admin.from("student_push_subscriptions").select("id,user_id,token").in("user_id", userIds);
   if (te) throw te;
   if (subscriptions?.length) {
    const raw = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
    if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is missing");
    const sa = JSON.parse(raw);
    const accessToken = await firebaseAccessToken(sa);
    const projectId = sa.project_id;
    if (!projectId) throw new Error("Firebase service account has no project_id");
    const title = "Material i ri në Vectorbase";
    const bodyText = subjectName + " · " + (m.title || "Material i ri");
    for (const sub of subscriptions) {
     try {
      const response = await fetch("https://fcm.googleapis.com/v1/projects/" + projectId + "/messages:send", {
       method: "POST",
       headers: { "Authorization": "Bearer " + accessToken, "Content-Type": "application/json" },
       body: JSON.stringify({ message: { token: sub.token, notification: { title, body: bodyText }, android: { priority: "HIGH", notification: { channel_id: "student_materials", sound: "default" } }, data: { materialId: String(m.id), subjectId: String(m.subject_id), url: "https://vectorbaseforstudents.netlify.app/" } } })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
       if (response.status === 404 || result?.error?.details?.some((d: any) => d.errorCode === "UNREGISTERED")) {
        await admin.from("student_push_subscriptions").delete().eq("id", sub.id);
       }
       throw new Error(result?.error?.message || "FCM HTTP " + response.status);
      }
      pushSent++;
     } catch (e) { pushFailed++; console.error("FCM send failed for subscription", sub.id, e); }
    }
   }
  }
 } catch (e) {
  pushFailed++;
  console.error("Student push delivery failed", e);
 }
\n return new Response(JSON.stringify({ok:failed===0&&pushFailed===0,material_id:m.id,branch:subject.branch,study_year:subject.study_year,email_recipients:profiles?.length??0,email_sent:sent,email_skipped:skipped,email_failed:failed,push_sent:pushSent,push_failed:pushFailed,push_skipped:pushSkipped}),{headers:cors});
});