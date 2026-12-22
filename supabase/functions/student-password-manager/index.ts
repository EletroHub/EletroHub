import { createClient } from "npm:@supabase/supabase-js@2";
const corsHeaders = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:Record<string,unknown>,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});
const enc=new TextEncoder();
const hash=async(v:string)=>{const d=await crypto.subtle.digest("SHA-256",enc.encode(v.trim().toUpperCase()));return Array.from(new Uint8Array(d)).map(b=>b.toString(16).padStart(2,"0")).join("")};
const same=(a:string,b:string)=>{if(a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0};
const makeCode=()=>{const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";const bytes=crypto.getRandomValues(new Uint8Array(15));return Array.from(bytes,b=>alphabet[b&31]).join("").match(/.{1,5}/g)!.join("-")};
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return json({error:"Method not allowed."},405);
 try{
  const url=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!serviceKey)return json({error:"Konfigurimi i serverit mungon."},500);
  const admin=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const p=await req.json().catch(()=>({})),action=typeof p.action==="string"?p.action:"";
  const auth=req.headers.get("Authorization")||"",token=auth.startsWith("Bearer ")?auth.slice(7):"";
  if(action==="issue_code"){
   if(!token)return json({error:"Hyr në llogarinë studentore për të krijuar kodin."},401);
   const {data,error}=await admin.auth.getUser(token),u=data?.user;
   if(error||!u)return json({error:"Sesioni nuk është i vlefshëm."},401);
   if(u.app_metadata?.role==="admin")return json({error:"Ky funksion është vetëm për studentët."},403);
   const {data:profile,error:pe}=await admin.from("student_profiles").select("user_id").eq("user_id",u.id).maybeSingle();
   if(pe)throw pe;if(!profile)return json({error:"Profili studentor nuk u gjet."},404);
   const code=makeCode(),meta={...(u.app_metadata||{}),password_recovery_code_hash:await hash(code),password_recovery_attempts:0,password_recovery_created_at:new Date().toISOString()};
   const {error:ue}=await admin.auth.admin.updateUserById(u.id,{app_metadata:meta});if(ue)throw ue;
   return json({success:true,recovery_code:code});
  }
  if(action==="recover"){
   const email=typeof p.email==="string"?p.email.trim().toLowerCase():"",code=typeof p.code==="string"?p.code.trim().toUpperCase():"",password=typeof p.password==="string"?p.password:"";
   if(!email||!code||password.length<6)return json({error:"Plotëso emailin e llogarisë, kodin dhe fjalëkalimin e ri (minimumi 6 karaktere)."},400);
   let target:any=null;
   for(let page=1;page<=10;page++){const {data,error}=await admin.auth.admin.listUsers({page,perPage:1000});if(error)throw error;target=(data.users||[]).find((u:any)=>(u.email||"").toLowerCase()===email)||null;if(target||(data.users||[]).length<1000)break}
   const generic="Të dhënat nuk përputhen ose kodi është bllokuar. Kontrollo kodin dhe provo përsëri.";
   if(!target||target.app_metadata?.role==="admin")return json({error:generic},400);
   const meta=target.app_metadata||{},attempts=Number(meta.password_recovery_attempts||0);
   if(!meta.password_recovery_code_hash||attempts>=10)return json({error:generic},400);
   if(!same(await hash(code),String(meta.password_recovery_code_hash))){await admin.auth.admin.updateUserById(target.id,{app_metadata:{...meta,password_recovery_attempts:attempts+1}});return json({error:generic},400)}
   const next={...meta};delete next.password_recovery_code_hash;delete next.password_recovery_attempts;delete next.password_recovery_created_at;
   const {error:ue}=await admin.auth.admin.updateUserById(target.id,{password,app_metadata:next});if(ue)throw ue;
   return json({success:true,message:"Fjalëkalimi u ndryshua. Tani mund të hysh me fjalëkalimin e ri."});
  }
  if(action==="admin_reset"){
   if(!token)return json({error:"Duhet të hysh si administrator."},401);
   const {data,error}=await admin.auth.getUser(token),caller=data?.user;
   if(error||!caller)return json({error:"Sesioni i administratorit nuk është i vlefshëm."},401);
   if(caller.app_metadata?.role!=="admin")return json({error:"Nuk ke autorizim administratori."},403);
   const userId=typeof p.user_id==="string"?p.user_id:"",password=typeof p.password==="string"?p.password:"";
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)||password.length<6)return json({error:"Zgjidh studentin dhe vendos fjalëkalim me të paktën 6 karaktere."},400);
   const {data:td,error:te}=await admin.auth.admin.getUserById(userId),target=td?.user;
   if(te||!target)return json({error:"Llogaria e studentit nuk u gjet."},404);
   if(target.app_metadata?.role==="admin"||target.id===caller.id)return json({error:"Nuk mund të rivendosësh këtë llogari."},403);
   const next={...(target.app_metadata||{})};delete next.password_recovery_code_hash;delete next.password_recovery_attempts;delete next.password_recovery_created_at;
   const {error:ue}=await admin.auth.admin.updateUserById(userId,{password,app_metadata:next});if(ue)throw ue;
   return json({success:true,message:"Fjalëkalimi i studentit u rivendos."});
  }
  return json({error:"Veprimi nuk njihet."},400);
 }catch(e){console.error("student-password-manager failed:",e);return json({error:e instanceof Error?e.message:"Operacioni dështoi."},500)}
});