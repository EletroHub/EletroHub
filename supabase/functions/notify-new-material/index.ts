import { createClient } from "npm:@supabase/supabase-js@2";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type, x-webhook-secret","Content-Type":"application/json"};
function esc(v:unknown){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] as string));}
function b64url(input: Uint8Array | string) {
 const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
 let binary = ""; for (const b of bytes) binary += String.fromCharCode(b);
 return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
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
async function recordDelivery(admin:any, row:any) {
 const {error}=await admin.from("student_notification_deliveries").upsert(row,{onConflict:"entity_id,subscription_id"});
 if(error) console.error("Could not persist notification delivery",error.message);
}

Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return new Response("Method not allowed",{status:405,headers:cors});
 const url=Deno.env.get("SUPABASE_URL");
 let serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!serviceKey){try{serviceKey=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")??"{}").default}catch{}}
 if(!url||!serviceKey)return new Response(JSON.stringify({error:"Supabase service configuration is missing"}),{status:503,headers:cors});
 const admin=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:expected,error:secretError}=await admin.rpc("get_material_email_webhook_secret");
 if(secretError||!expected)return new Response(JSON.stringify({error:"Material webhook secret is unavailable"}),{status:503,headers:cors});
 if(req.headers.get("x-webhook-secret")!==expected)return new Response(JSON.stringify({error:"Unauthorized"}),{status:401,headers:cors});
 let payload:any;try{payload=await req.json()}catch{return new Response(JSON.stringify({error:"Invalid JSON"}),{status:400,headers:cors})}
 const m=payload?.record;
 if(!m?.id||m.is_published!==true)return new Response(JSON.stringify({skipped:true}),{headers:cors});
 const isGlobal=payload?.table==="global_study_resources"||Boolean(m.resource_type);
 const entityType=isGlobal?"global_resource":"study_material";
 let subjectName="";
 let branch:string|null=null;
 let studyYear:number|null=null;
 if(isGlobal){
  branch=m.branch||null;
  studyYear=m.study_year?Number(m.study_year):null;
  const resourceLabels:Record<string,string>={thesis:"Teza ndër vite",assignment:"Detyrë kursi",course:"Kurs",laboratory:"Laborator"};
  subjectName=m.subject_name||resourceLabels[m.resource_type]||"Burim akademik";
 }else{
  const {data:subject,error:se}=await admin.from("study_subjects").select("name,branch,study_year").eq("id",m.subject_id).maybeSingle();
  if(se||!subject)return new Response(JSON.stringify({error:se?.message??"Subject not found"}),{status:404,headers:cors});
  subjectName=subject.name??"Material i ri";branch=subject.branch;studyYear=Number(subject.study_year);
 }
 let profilesQuery=admin.from("student_profiles").select("user_id,email_notifications").order("created_at");
 if(branch&&branch!=="Të gjitha degët"&&branch!=="Të gjitha")profilesQuery=profilesQuery.eq("branch",branch);
 if(studyYear)profilesQuery=profilesQuery.eq("study_year",studyYear);
 const {data:profiles,error:pe}=await profilesQuery;
 if(pe)return new Response(JSON.stringify({error:pe.message}),{status:500,headers:cors});
 let emailSent=0,emailFailed=0;
 const brevoKey=Deno.env.get("BREVO_API_KEY"),from=Deno.env.get("EMAIL_FROM");
 if(!isGlobal&&brevoKey&&from){
  for(const p of (profiles??[]).filter((x:any)=>x.email_notifications===true)){
   const {data:old}=await admin.from("material_email_deliveries").select("id,status").eq("material_id",m.id).eq("user_id",p.user_id).maybeSingle();
   if(old?.status==="sent")continue;
   const {data:userData,error:ue}=await admin.auth.admin.getUserById(p.user_id);const email=userData?.user?.email;
   if(ue||!email){emailFailed++;continue;}
   const {data:delivery,error:de}=await admin.from("material_email_deliveries").upsert({material_id:m.id,user_id:p.user_id,status:"pending"},{onConflict:"material_id,user_id"}).select("id").single();
   if(de||!delivery){emailFailed++;continue;}
   const kind=m.material_type==="exam"?"tezë provimi":m.material_type==="seminar"?"seminar":"leksion";
   const html=`<!doctype html><html><body style="margin:0;background:#f4f6f2;padding:32px;font-family:Arial,sans-serif;color:#172018"><div style="max-width:560px;margin:auto;background:#fff;border-radius:14px;padding:30px"><p style="color:#52743d;font-size:12px;letter-spacing:2px;font-weight:bold">VECTORBASE FOR ENGINEERING</p><h1 style="font-size:24px">Material i ri është publikuar!</h1><p>Një ${esc(kind)} i ri është shtuar për degën ${esc(branch)}, viti ${esc(studyYear)}.</p><div style="padding:18px;background:#f2f5ef;border-radius:10px"><p style="margin:0 0 8px;color:#64705f;font-size:12px">LËNDA</p><h2 style="margin:0 0 12px;font-size:19px">${esc(subjectName)}</h2><p style="margin:0">${esc(m.title)}</p></div><p style="margin:25px 0"><a href="${esc(m.file_url||"https://vectorbaseforstudents.netlify.app/")}" style="display:inline-block;background:#b7d68b;color:#14200d;text-decoration:none;padding:13px 20px;border-radius:7px;font-weight:bold">Hap materialin</a></p></div></body></html>`;
   try{
    const r=await fetch("https://api.brevo.com/v3/smtp/email",{method:"POST",headers:{"api-key":brevoKey,"Content-Type":"application/json"},body:JSON.stringify({sender:{name:"Vectorbase for Engineering",email:from},to:[{email}],subject:`Vectorbase: ${kind} i ri në ${subjectName}`,htmlContent:html})});
    const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d?.message||d?.error||String(r.status));
    await admin.from("material_email_deliveries").update({status:"sent",provider_id:d.id??null,sent_at:new Date().toISOString(),error_message:null}).eq("id",delivery.id);emailSent++;
   }catch(e){await admin.from("material_email_deliveries").update({status:"failed",error_message:e instanceof Error?e.message:"Email failed"}).eq("id",delivery.id);emailFailed++;}
  }
 }
 const userIds=(profiles??[]).map((p:any)=>p.user_id).filter(Boolean);
 let subscriptions:any[]=[];
 if(userIds.length){
  const {data,error}=await admin.from("student_push_subscriptions").select("id,user_id,token,platform").in("user_id",userIds);
  if(error)return new Response(JSON.stringify({error:error.message}),{status:500,headers:cors});
  subscriptions=data||[];
 }
 let pushSent=0,pushFailed=0;
 const subscribedUsers=new Set(subscriptions.map((s:any)=>s.user_id));
 for(const profile of (profiles??[]).filter((p:any)=>!subscribedUsers.has(p.user_id))){
  await recordDelivery(admin,{entity_id:m.id,entity_type:entityType,entity_title:String(m.title||subjectName),subject_title:subjectName,user_id:profile.user_id,subscription_id:null,platform:"android",status:"not_registered",error_message:"Studenti nuk ka pajisje të regjistruar për njoftime.",sent_at:new Date().toISOString()});
 }
 if(subscriptions.length){
  const raw=Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
  let accessToken:string|null=null,projectId:string|null=null,setupError:string|null=null;
  try{if(!raw)throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is missing");const sa=JSON.parse(raw);projectId=sa.project_id;accessToken=await firebaseAccessToken(sa);if(!projectId)throw new Error("Firebase service account has no project_id");}
  catch(e){setupError=e instanceof Error?e.message:"Firebase setup failed";}
  for(const sub of subscriptions){
   const base={entity_id:m.id,entity_type:entityType,entity_title:String(m.title||subjectName),subject_title:subjectName,user_id:sub.user_id,subscription_id:sub.id,platform:sub.platform||"android",sent_at:new Date().toISOString()};
   if(setupError||!accessToken||!projectId){
    pushFailed++;await recordDelivery(admin,{...base,status:"failed",error_message:setupError||"Firebase is unavailable"});continue;
   }
   try{
    const response=await fetch("https://fcm.googleapis.com/v1/projects/"+projectId+"/messages:send",{method:"POST",headers:{"Authorization":"Bearer "+accessToken,"Content-Type":"application/json"},body:JSON.stringify({message:{token:sub.token,notification:{title:"Material i ri në Vectorbase",body:subjectName+" · "+(m.title||"Material i ri")},android:{priority:"HIGH",notification:{channel_id:"student_materials",sound:"default"}},data:{entityId:String(m.id),entityType,entityTitle:String(m.title||subjectName),resourceType:String(m.resource_type||m.material_type||""),materialId:isGlobal?"":String(m.id),resourceId:isGlobal?String(m.id):"",url:"https://vectorbaseforstudents.netlify.app/"}}})});
    const result=await response.json().catch(()=>({}));
    if(!response.ok){
     if(response.status===404||result?.error?.details?.some((d:any)=>d.errorCode==="UNREGISTERED")){await admin.from("student_push_subscriptions").delete().eq("id",sub.id);const {count}=await admin.from("student_push_subscriptions").select("id",{count:"exact",head:true}).eq("user_id",sub.user_id);if((count??0)===0)await admin.from("student_push_device_status").delete().eq("user_id",sub.user_id);}
     throw new Error(result?.error?.message||"FCM HTTP "+response.status);
    }
    pushSent++;await recordDelivery(admin,{...base,status:"accepted",provider_message_id:result.name||null,error_message:null});
   }catch(e){pushFailed++;await recordDelivery(admin,{...base,status:"failed",error_message:e instanceof Error?e.message:"FCM send failed"});}
  }
 }
 return new Response(JSON.stringify({ok:emailFailed===0&&pushFailed===0,entity_id:m.id,entity_type:entityType,branch,study_year:studyYear,recipients:profiles?.length??0,push_devices:subscriptions.length,push_accepted:pushSent,push_failed:pushFailed,email_sent:emailSent,email_failed:emailFailed}),{headers:cors});
});
