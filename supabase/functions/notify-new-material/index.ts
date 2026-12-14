import { createClient } from "npm:@supabase/supabase-js@2";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type, x-webhook-secret","Content-Type":"application/json"};
function esc(v:unknown){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] as string));}
Deno.serve(async(req:Request)=>{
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
 return new Response(JSON.stringify({ok:failed===0,material_id:m.id,branch:subject.branch,study_year:subject.study_year,recipients:profiles?.length??0,sent,skipped,failed}),{headers:cors});
});