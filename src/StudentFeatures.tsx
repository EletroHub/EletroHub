import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { MessageCircle, X, Send, UserRound, LogIn, UserPlus, LogOut, Mic, Square, Trash2, Headphones, BookOpen, Bell, GraduationCap, Layers3 } from 'lucide-react'
import { studentSupabase } from './lib/studentSupabase'
import { supabase } from './lib/supabase'


type AdminNotification = { id:string; event_type:'student_registration'|'student_message'; title:string; body:string; related_id:string|null; created_at:string; read_at:string|null }
export function AdminDashboard() {
 const [stats,setStats]=useState({pending:0,students:0,messages:0,materials:0,projects:0})
 const [notifications,setNotifications]=useState<AdminNotification[]>([])
 const [unread,setUnread]=useState(0)
 const [noticeStatus,setNoticeStatus]=useState(typeof Notification==='undefined'?'Nuk mbështetet':Notification.permission)
 const [loading,setLoading]=useState(true),[error,setError]=useState('')
 const serviceWorkerRef=useRef<ServiceWorkerRegistration|null>(null)
 useEffect(()=>{if(!('serviceWorker' in navigator))return; navigator.serviceWorker.register('/admin-sw.js').then(reg=>{serviceWorkerRef.current=reg}).catch(()=>{});},[])
 const refresh=async()=>{
  if(!supabase)return
  const [p,s,m,d,pr,n]=await Promise.all([
   supabase.from('student_registration_requests').select('id',{count:'exact',head:true}).eq('status','pending'),
   supabase.from('student_profiles').select('user_id',{count:'exact',head:true}).eq('approved',true),
   supabase.from('chat_messages').select('id',{count:'exact',head:true}).neq('sender_role','admin'),
   supabase.from('study_materials').select('id',{count:'exact',head:true}),
   supabase.from('projects').select('id',{count:'exact',head:true}),
   supabase.from('admin_notifications').select('*').order('created_at',{ascending:false}).limit(15)
  ])
  const failure=[p,s,m,d,pr,n].find(x=>x.error)
  if(failure?.error){setError(failure.error.message);setLoading(false);return}
  setStats({pending:p.count||0,students:s.count||0,messages:m.count||0,materials:d.count||0,projects:pr.count||0})
  const rows=(n.data||[]) as AdminNotification[]
  setNotifications(rows);setUnread(rows.filter(x=>!x.read_at).length);setLoading(false)
 }
 useEffect(()=>{
  if(!supabase)return
  let live=true
  const initial=async()=>{await refresh()}
  initial()
  const channel=supabase.channel('admin-notification-center')
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'admin_notifications'},payload=>{
    const item=payload.new as AdminNotification
    if(!live)return
    setNotifications(v=>[item,...v].slice(0,15));setUnread(v=>v+1)
    setStats(v=>({...v,pending:v.pending+(item.event_type==='student_registration'?1:0),messages:v.messages+(item.event_type==='student_message'?1:0)}))
   }).subscribe()
  return()=>{live=false;supabase?.removeChannel(channel)}
 },[])
 async function markRead(id:string){
  if(!supabase)return
  const {error}=await supabase.from('admin_notifications').update({read_at:new Date().toISOString()}).eq('id',id)
  if(error){setError(error.message);return}
  setNotifications(v=>v.map(x=>x.id===id?{...x,read_at:new Date().toISOString()}:x));setUnread(v=>Math.max(0,v-1))
 }
 async function markAllRead(){
  if(!supabase)return
  const ids=notifications.filter(x=>!x.read_at).map(x=>x.id)
  if(!ids.length)return
  const {error}=await supabase.from('admin_notifications').update({read_at:new Date().toISOString()}).in('id',ids)
  if(error){setError(error.message);return}
  setNotifications(v=>v.map(x=>({...x,read_at:x.read_at||new Date().toISOString()})));setUnread(0)
 }
 async function enableNotifications(){
  if(typeof Notification==='undefined'){setNoticeStatus('Nuk mbështetet');return}
  const permission=await Notification.requestPermission();setNoticeStatus(permission)
  if(permission==='granted'){
   try{serviceWorkerRef.current=await navigator.serviceWorker.register('/admin-sw.js');await serviceWorkerRef.current.showNotification('WebStudentor · Njoftimet aktive',{body:'Njoftimet për mesazhe dhe regjistrime janë aktivizuar.',icon:'/admin-icon.svg',badge:'/admin-icon.svg'})}
   catch{new Notification('WebStudentor · Njoftimet aktive',{body:'Njoftimet janë aktivizuar.'})}
  }
 }
 return <section className="admin-dashboard">
  <div className="admin-dashboard-heading"><div><span className="section-kicker">ADMINISTRATION / OVERVIEW</span><h2>Qendra e kontrollit</h2><p>Gjendja e platformës dhe aktivitetet e fundit në një vend.</p></div><div className="admin-dashboard-actions"><span className="admin-unread"><Bell size={15}/> {unread} të palexuara</span><button type="button" onClick={enableNotifications}><Bell size={15}/> Njoftimet: {noticeStatus}</button><button type="button" onClick={refresh}>Rifresko</button></div></div>
  <div className="admin-stat-grid">
   <a href="#admin-registrations"><small>REGJISTRIME NË PRITJE</small><strong>{loading?'—':stats.pending}</strong><span>Shqyrto kërkesat <UserPlus size={14}/></span></a>
   <a href="#admin-registrations"><small>STUDENTË TË APROVUAR</small><strong>{loading?'—':stats.students}</strong><span>Llogari aktive <GraduationCap size={14}/></span></a>
   <a href="#admin-messages"><small>MESAZHE STUDENTËSH</small><strong>{loading?'—':stats.messages}</strong><span>Hap inbox-in <MessageCircle size={14}/></span></a>
   <a href="#admin-upload"><small>MATERIALE TË RUajtURA</small><strong>{loading?'—':stats.materials}</strong><span>Menaxho dokumentet <BookOpen size={14}/></span></a>
   <div><small>PROJEKTE NË ARKIV</small><strong>{loading?'—':stats.projects}</strong><span>Gjendja e koleksionit <Layers3 size={14}/></span></div>
  </div>
  <div className="admin-notification-panel"><div className="admin-notification-head"><div><span className="section-kicker">LIVE ACTIVITY / AUDIT TRAIL</span><h3>Qendra e njoftimeve</h3></div><button type="button" onClick={markAllRead} disabled={!unread}>Shëno të gjitha si të lexuara</button></div>
   {notifications.length? <div className="admin-notification-list">{notifications.map(item=><article key={item.id} className={!item.read_at?'unread':''}><span className="admin-notification-icon">{item.event_type==='student_registration'?<UserPlus size={17}/>:<MessageCircle size={17}/>}</span><div><b>{item.title}</b><p>{item.body}</p><small>{new Date(item.created_at).toLocaleString('sq-AL')}</small></div><div className="admin-notification-actions"><a href={item.event_type==='student_registration'?'#admin-registrations':'#admin-messages'}>{item.event_type==='student_registration'?'Shqyrto':'Hap mesazhet'}</a>{!item.read_at&&<button type="button" onClick={()=>markRead(item.id)}>Lexuar</button>}</div></article>)}</div>:<p className="admin-empty-notifications">{loading?'Po ngarkohen aktivitetet…':'Nuk ka ende njoftime. Regjistrimet dhe mesazhet e reja do të shfaqen këtu.'}</p>}
  </div>{error&&<p className="notice error">{error}</p>}
 </section>
}

type Profile = { user_id:string; full_name:string; branch:string; study_year:number; email_notifications?:boolean; approved?:boolean; email?:string }
type Conversation = { id:string; full_name:string; branch:string; study_year:number; is_guest:boolean; user_id:string|null; updated_at:string }
type ChatMessage = { id:string; conversation_id:string; sender_id:string|null; sender_role:'student'|'admin'|'guest'; body:string|null; attachment_url:string|null; attachment_type:string|null; created_at:string; deleted_at:string|null }

export function StudentFeatures() {
 const [student,setStudent]=useState<any>(null),[profile,setProfile]=useState<Profile|null>(null)
 const [authMode,setAuthMode]=useState<'login'|'register'>('register')
 const [authOpen,setAuthOpen]=useState(false),[authBusy,setAuthBusy]=useState(false),[authNotice,setAuthNotice]=useState('')
 const [fullName,setFullName]=useState(''),[branch,setBranch]=useState(''),[year,setYear]=useState('1'),[email,setEmail]=useState(''),[password,setPassword]=useState('')
 const [chatOpen,setChatOpen]=useState(false),[conversation,setConversation]=useState<string|null>(null),[messages,setMessages]=useState<ChatMessage[]>([])
 const [draft,setDraft]=useState('')
 const [chatBusy,setChatBusy]=useState(false),[chatError,setChatError]=useState(''),[recording,setRecording]=useState(false)
 const [recorder,setRecorder]=useState<MediaRecorder|null>(null)
 const endRef=useRef<HTMLDivElement>(null)
 useEffect(()=>{const client=studentSupabase;if(!client)return;let active=true;const syncProfile=async(u:any)=>{setStudent(u||null);if(!u){setProfile(null);return}const {data,error}=await client.from('student_profiles').select('*').eq('user_id',u.id).maybeSingle();if(!active)return;setProfile(error||!data?null:data as Profile)};client.auth.getSession().then(({data})=>syncProfile(data.session?.user||null));const {data:{subscription}}=client.auth.onAuthStateChange((_e,s)=>{void syncProfile(s?.user||null)});return()=>{active=false;subscription.unsubscribe()}},[])
 useEffect(()=>{endRef.current?.scrollIntoView({behavior:'smooth'})},[messages,chatOpen])
 useEffect(()=>{const client=studentSupabase;if(!client||!conversation)return;const channel=client.channel('student-chat-'+conversation).on('postgres_changes',{event:'*',schema:'public',table:'chat_messages',filter:'conversation_id=eq.'+conversation},payload=>{const row=payload.new as ChatMessage;if(row?.id)setMessages(v=>v.some(x=>x.id===row.id)?v:v.concat(row))}).subscribe();return()=>{client.removeChannel(channel)}},[conversation])
 async function authenticate(e:FormEvent){e.preventDefault();if(!studentSupabase)return;setAuthBusy(true);setAuthNotice('');try{if(authMode==='register'){const {data,error}=await studentSupabase.auth.signUp({email:email.trim().toLowerCase(),password,options:{emailRedirectTo:'https://webstudentor.netlify.app/',data:{full_name:fullName.trim(),branch:branch.trim(),study_year:Number(year)}}});if(error)throw error;if(!data.user)throw new Error('Supabase nuk ktheu përdoruesin e regjistruar.');const {error:requestError}=await studentSupabase.rpc('submit_student_registration',{p_auth_user_id:data.user.id,p_email:email.trim().toLowerCase(),p_full_name:fullName.trim(),p_branch:branch.trim(),p_study_year:Number(year)});if(requestError)throw requestError;await studentSupabase.auth.signOut();setAuthNotice('Regjistrimi u dërgua me sukses. Llogaria pret miratimin e administratorit. Pas miratimit, hyr me email dhe fjalëkalim.');}else{const {data,error}=await studentSupabase.auth.signInWithPassword({email:email.trim().toLowerCase(),password});if(error)throw error;if(!data.user)throw new Error('Hyrja nuk u përfundua. Provo përsëri.');const {data:profileData,error:profileError}=await studentSupabase.from('student_profiles').select('*').eq('user_id',data.user.id).maybeSingle();if(profileError)throw profileError;if(profileData){if(profileData.approved===false)throw new Error('Llogaria jote pret miratimin e administratorit.');setStudent(data.user);setProfile(profileData as Profile)}else{const {data:req,error:reqError}=await studentSupabase.from('student_registration_requests').select('*').eq('auth_user_id',data.user.id).maybeSingle();if(reqError)throw reqError;if(!req||req.status!=='approved'){await studentSupabase.auth.signOut();setStudent(null);setProfile(null);setAuthNotice(req?.status==='rejected'?'Kërkesa për regjistrim është refuzuar. Kontakto administratorin.':'Llogaria u identifikua, por pret miratimin e administratorit.');return}setAuthNotice('Miratimi u gjet, por profili nuk është krijuar ende. Kontakto administratorin.');return}setAuthNotice('Hyrja u krye me sukses. Llogaria jote ruhet në këtë pajisje deri sa të dalësh vetë.')}}catch(e:any){setAuthNotice(e.message||'Nuk u krye veprimi.')}finally{setAuthBusy(false)}}
 async function toggleEmailNotifications(){if(!studentSupabase||!student||!profile)return;const next=profile.email_notifications===false;const {error}=await studentSupabase.from('student_profiles').update({email_notifications:next}).eq('user_id',student.id);if(error){setAuthNotice(error.message);return}setProfile({...profile,email_notifications:next})}
 async function signOut(){await studentSupabase?.auth.signOut();setStudent(null);setProfile(null);setAuthOpen(false);setAuthNotice('')}
 async function openChat(){setChatError('');if(!studentSupabase)return;const {data:{session},error:sessionError}=await studentSupabase.auth.getSession();if(sessionError){setChatError(sessionError.message);return}const activeUser=session?.user||null;if(!activeUser||activeUser.is_anonymous){setAuthMode('login');setAuthOpen(true);setAuthNotice('Hyr në llogarinë tënde studentore për t’i shkruar administratorit.');setChatOpen(false);return}setChatOpen(true);setMessages([]);setConversation(null);setChatBusy(true);try{const {data:profileData,error:profileError}=await studentSupabase.from('student_profiles').select('*').eq('user_id',activeUser.id).maybeSingle();if(profileError)throw profileError;if(!profileData||profileData.approved===false)throw new Error('Profili yt ende nuk është miratuar nga administratori.');setStudent(activeUser);setProfile(profileData as Profile);const q=await studentSupabase.from('chat_conversations').select('id').eq('user_id',activeUser.id).eq('is_guest',false).eq('status','open').order('created_at',{ascending:false}).limit(1).maybeSingle();if(q.error)throw q.error;let id=q.data?.id;if(!id){const {data,error}=await studentSupabase.from('chat_conversations').insert({user_id:activeUser.id,full_name:profileData.full_name,branch:profileData.branch,study_year:profileData.study_year,is_guest:false,visitor_token:null}).select('id').single();if(error)throw error;id=data.id}setConversation(id);const {data,error}=await studentSupabase.from('chat_messages').select('*').eq('conversation_id',id).order('created_at');if(error)throw error;setMessages((data||[]) as ChatMessage[])}catch(e:any){setChatError(e.message||'Nuk u hap biseda.')}finally{setChatBusy(false)}}
 async function sendMessage(e?:FormEvent, audioData?:string){e?.preventDefault();const client=studentSupabase;if(!client||!conversation||(!draft.trim()&&!audioData)||chatBusy)return;setChatBusy(true);setChatError('');try{const {data:{user:currentUser},error:userError}=await client.auth.getUser();if(userError)throw userError;if(!currentUser)throw new Error('Sesioni yt ka skaduar. Hape përsëri chat-in.');const payload={conversation_id:conversation,sender_id:currentUser.id,sender_role:'student',body:draft.trim()||null,attachment_url:audioData||null,attachment_type:audioData?'audio':null};const {data,error}=await client.from('chat_messages').insert(payload).select('*').single();if(error)throw error;setMessages(v=>v.some(x=>x.id===data.id)?v:[...v,data as ChatMessage]);setDraft('')}catch(e:any){setChatError(e.message||'Mesazhi nuk u dërgua.')}finally{setChatBusy(false)}}
 async function recordAudio(){if(recording){recorder?.stop();setRecording(false);return}try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});const chunks:BlobPart[]=[];const mr=new MediaRecorder(stream);mr.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};mr.onstop=()=>{stream.getTracks().forEach(t=>t.stop());const blob=new Blob(chunks,{type:mr.mimeType||'audio/webm'});if(blob.size>5*1024*1024){setChatError('Audio është mbi 5 MB. Regjistro një mesazh më të shkurtër.');return}const reader=new FileReader();reader.onload=()=>sendMessage(undefined,String(reader.result));reader.readAsDataURL(blob)};mr.start();setRecorder(mr);setRecording(true)}catch{setChatError('Lejo përdorimin e mikrofonit në telefon për të dërguar audio.')}}
 async function deleteMessage(m:ChatMessage){if(!studentSupabase||!student||m.sender_id!==student.id)return;const stamp=new Date().toISOString();const {error}=await studentSupabase.from('chat_messages').update({deleted_at:stamp,body:null,attachment_url:null}).eq('id',m.id).eq('sender_id',student.id);if(!error)setMessages(v=>v.map(x=>x.id===m.id?{...x,deleted_at:stamp,body:null,attachment_url:null}:x))}
 async function closeChat(){if(recorder?.state==='recording')recorder.stop();setChatOpen(false);setConversation(null);setMessages([]);setDraft('')}
 return <>
  <section className="student-hub"><div><span className="section-kicker">STUDENT SPACE / WEB STUDENT FOR ENGINEERING</span><h2>Hapësira jote e <em>studimit.</em></h2><p>Krijo llogarinë tënde studentore ose hyr për të ruajtur bisedat dhe për të marrë njoftime.</p></div><div className="student-hub-actions">{student&&profile?<><span className="student-greeting"><UserRound size={16}/> {profile.full_name}</span><label className="student-email-pref"><input type="checkbox" checked={profile.email_notifications!==false} onChange={toggleEmailNotifications}/> Email për materiale të reja</label><button onClick={signOut}><LogOut size={15}/> Dil</button></>:<button onClick={()=>{setAuthOpen(true);setAuthMode('register')}}><UserPlus size={16}/> Regjistrohu / Hyr</button>}{student&&profile&&<button className="student-chat-launch" onClick={openChat}><MessageCircle size={17}/> Mesazh administratorit</button>}</div></section>
  {authOpen&&<div className="student-modal-backdrop" onClick={()=>setAuthOpen(false)}><section className="student-modal" onClick={e=>e.stopPropagation()}><button className="student-modal-close" onClick={()=>setAuthOpen(false)}><X size={18}/></button><span className="section-kicker">WEB STUDENT FOR ENGINEERING / STUDENT ACCOUNT</span><h2>{authMode==='register'?'Krijo llogari':'Mirë se u ktheve'}</h2><div className="student-auth-tabs"><button type="button" className={authMode==='register'?'active':''} onClick={()=>setAuthMode('register')}>Regjistrohu</button><button type="button" className={authMode==='login'?'active':''} onClick={()=>setAuthMode('login')}>Hyr</button></div><form onSubmit={authenticate}>{authMode==='register'&&<><label>Emri dhe mbiemri<input required value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Emër Mbiemër"/></label><label>Dega<input required value={branch} onChange={e=>setBranch(e.target.value)} placeholder="P.sh. Inxhinieri Elektronike"/></label><label>Viti<select value={year} onChange={e=>setYear(e.target.value)}>{[1,2,3,4,5,6].map(n=><option key={n} value={n}>{n}{n===1?'‑rë':'‑të'} vit</option>)}</select></label></>}<label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="email@..."/></label><label>Fjalëkalimi<input type="password" minLength={6} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Minimumi 6 karaktere"/></label><button className="student-primary" disabled={authBusy}>{authBusy?'Duke punuar…':authMode==='register'?'Krijo llogarinë':'Hyr në llogari'}</button></form>{authNotice&&<p className="notice">{authNotice}</p>}</section></div>}
  {student&&profile&&<button className="chat-fab" style={{position:"fixed",top:"20px",left:"20px",right:"auto",bottom:"auto",zIndex:1000}} onClick={openChat} aria-label="Hap mesazhet"><MessageCircle size={22}/><span>Mesazhet</span></button>}
  {chatOpen&&<div className="chat-window" style={{position:"fixed",top:"76px",left:"20px",right:"auto",bottom:"auto",zIndex:1001}}><header><div><b>MESAZHET E ADMINISTRATORIT</b><small>Bisedë private me administratorin</small></div><button onClick={closeChat}><X size={18}/></button></header>
   {!conversation?<div className="chat-start"><p>{chatBusy?'Po hapet biseda jote…':'Biseda nuk u hap.'}</p><button onClick={openChat} disabled={chatBusy}>Provo përsëri</button></div>:<><div className="chat-messages">{messages.map(m=><article key={m.id} className={'chat-message '+(m.sender_role==='admin'?'from-admin':'from-student')}>{m.deleted_at?<i>Mesazhi u fshi</i>:<>{m.body&&<p>{m.body}</p>}{m.attachment_type==='audio'&&m.attachment_url&&<audio controls src={m.attachment_url}/>}<small>{new Date(m.created_at).toLocaleTimeString('sq-AL',{hour:'2-digit',minute:'2-digit'})}</small></>}{student&&m.sender_id===student.id&&!m.deleted_at&&<button className="message-delete" onClick={()=>deleteMessage(m)}><Trash2 size={12}/></button>}</article>)}<div ref={endRef}/></div><form className="chat-compose" onSubmit={e=>sendMessage(e)}><button type="button" className={recording?'recording':''} onClick={recordAudio}>{recording?<Square size={17}/>:<Mic size={17}/>}</button><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Shkruaj një mesazh..." disabled={chatBusy}/><button type="submit" disabled={chatBusy||!draft.trim()}><Send size={17}/></button></form></>}
   {chatError&&<p className="chat-error">{chatError}</p>}<footer><span>Mesazhet private · WEBSTUDENTOR</span><span>Student i regjistruar</span></footer>
  </div>}
 </>
}


type AdminProject = { id:string; title:string; description:string|null; status:'pending'|'approved'|'rejected'|'archived'; repository_url:string|null; stars:number; forks:number; created_at:string }
export function ProjectManagement() {
 const [rows,setRows]=useState<AdminProject[]>([]),[filter,setFilter]=useState<'all'|'pending'|'approved'|'rejected'|'archived'>('all'),[query,setQuery]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState<string|null>(null),[error,setError]=useState('')
 const load=async()=>{if(!supabase)return;setLoading(true);const {data,error}=await supabase.from('projects').select('id,title,description,status,repository_url,stars,forks,created_at').order('created_at',{ascending:false});if(error)setError(error.message);else{setRows((data||[]) as AdminProject[]);setError('')}setLoading(false)}
 useEffect(()=>{load();if(!supabase)return;const channel=supabase.channel('admin-project-management').on('postgres_changes',{event:'*',schema:'public',table:'projects'},()=>{load()}).subscribe();return()=>{supabase?.removeChannel(channel)}},[])
 async function changeStatus(row:AdminProject,status:AdminProject['status']){if(!supabase)return;setBusy(row.id);const {error}=await supabase.from('projects').update({status,published_at:status==='approved'?new Date().toISOString():null}).eq('id',row.id);if(error)setError(error.message);else setRows(v=>v.map(x=>x.id===row.id?{...x,status}:x));setBusy(null)}
 const shown=rows.filter(r=>(filter==='all'||r.status===filter)&&[r.title,r.description||'',r.repository_url||''].join(' ').toLowerCase().includes(query.toLowerCase()))
 return <section id="admin-projects" className="admin-inbox admin-project-management"><div className="admin-inbox-head"><div><span className="section-kicker">PROJECT ARCHIVE / MODERATION</span><h2>Menaxhimi i projekteve</h2><p>Kontrollo çfarë publikohet në koleksionin kryesor të platformës.</p></div><div className="admin-inbox-tools"><span className="admin-inbox-count">{rows.length} projekte</span><button type="button" onClick={load}>Rifresko</button></div></div>
  <div className="admin-directory-toolbar"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Kërko projektin…"/><div><button className={filter==='all'?'active':''} onClick={()=>setFilter('all')}>Të gjitha</button><button className={filter==='pending'?'active':''} onClick={()=>setFilter('pending')}>Në pritje</button><button className={filter==='approved'?'active':''} onClick={()=>setFilter('approved')}>Publikuara</button><button className={filter==='rejected'?'active':''} onClick={()=>setFilter('rejected')}>Refuzuara</button><button className={filter==='archived'?'active':''} onClick={()=>setFilter('archived')}>Arkivuara</button></div></div>
  {loading?<p className="study-empty small">Po ngarkohen projektet…</p>:shown.length?<div className="admin-project-list">{shown.map(row=><article key={row.id}><div><b>{row.title}</b><p>{row.description||'Pa përshkrim'}</p><small>{row.stars} yje · {row.forks} forks · {new Date(row.created_at).toLocaleDateString('sq-AL')}</small>{row.repository_url&&<a href={row.repository_url} target="_blank" rel="noreferrer">Hap repository-n ↗</a>}</div><div className="admin-project-actions"><span className={'admin-project-status '+row.status}>{row.status==='approved'?'PUBLIKUAR':row.status==='pending'?'NË PRITJE':row.status==='rejected'?'REFUZUAR':'ARKIVUAR'}</span>{row.status!=='approved'&&<button disabled={!!busy} onClick={()=>changeStatus(row,'approved')}>{busy===row.id?'…':'Aprovo'}</button>}{row.status!=='rejected'&&<button className="delete-document" disabled={!!busy} onClick={()=>changeStatus(row,'rejected')}>Refuzo</button>}{row.status!=='archived'&&<button disabled={!!busy} onClick={()=>changeStatus(row,'archived')}>Arkivo</button>}</div></article>)}</div>:<p className="study-empty small">Nuk ka projekte në këtë kategori.</p>}
  {error&&<p className="notice error">{error}</p>}
 </section>
}
type AdminStudent = { user_id:string; email:string|null; full_name:string; branch:string; study_year:number; approved:boolean; created_at:string }

export function CreateStudentAccount() {
 const [fullName,setFullName]=useState(''),[email,setEmail]=useState(''),[branch,setBranch]=useState('Inxhinieri Elektronike'),[year,setYear]=useState('1'),[password,setPassword]=useState('')
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[created,setCreated]=useState(false)
 async function create(e:FormEvent){
  e.preventDefault();if(!supabase)return
  setBusy(true);setMessage('');setCreated(false)
  try{
   const {data,error}=await supabase.functions.invoke('create-student-account',{body:{full_name:fullName.trim(),email:email.trim().toLowerCase(),branch:branch.trim(),study_year:Number(year),password}})
   if(error)throw error
   if(data?.error)throw new Error(data.error)
   setCreated(true);setMessage('Llogaria u krijua dhe u aktivizua. Studenti mund të hyjë menjëherë me emailin dhe fjalëkalimin e vendosur.')
   setFullName('');setEmail('');setPassword('')
  }catch(e:any){setMessage(e?.context?.error||e.message||'Nuk u krijua llogaria.')}
  finally{setBusy(false)}
 }
 return <section className="admin-inbox admin-create-student">
  <div className="admin-inbox-head"><div><span className="section-kicker">STUDENT ACCOUNTS / ADMIN ONLY</span><h2>Krijo llogari studenti</h2><p>Vetëm administratori mund të hapë llogari. Studenti hyn me email dhe fjalëkalim; nuk ka më Sign Up.</p></div></div>
  <form className="admin-upload" onSubmit={create}>
   <div className="admin-fields">
    <label>Emri dhe mbiemri<input required maxLength={120} value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Emri i studentit"/></label>
    <label>Email i studentit<input required type="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="student@email.com"/></label>
    <label>Dega<input required maxLength={120} value={branch} onChange={e=>setBranch(e.target.value)} placeholder="Dega / programi"/></label>
    <label>Viti i studimit<select value={year} onChange={e=>setYear(e.target.value)}>{[1,2,3,4,5,6].map(n=><option key={n} value={n}>Viti {n}</option>)}</select></label>
    <label>Fjalëkalimi fillestar<input required type="password" minLength={8} maxLength={72} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Minimumi 8 karaktere"/></label>
   </div>
   <div className="cover-editor-actions"><button type="submit" disabled={busy}>{busy?'Duke krijuar llogarinë…':'Krijo dhe aktivizo studentin'}</button></div>
  </form>
  {message&&<p className={created?'notice':'notice error'} role="status">{message}</p>}
 </section>
}

export function StudentDirectory() {
 const [rows,setRows]=useState<AdminStudent[]>([]),[query,setQuery]=useState(''),[filter,setFilter]=useState<'all'|'approved'|'inactive'>('all'),[loading,setLoading]=useState(true),[error,setError]=useState('')
 const load=async()=>{if(!supabase)return;setLoading(true);const {data,error}=await supabase.from('student_profiles').select('user_id,email,full_name,branch,study_year,approved,created_at').order('created_at',{ascending:false});if(error)setError(error.message);else{setRows((data||[]) as AdminStudent[]);setError('')}setLoading(false)}
 useEffect(()=>{load();if(!supabase)return;const channel=supabase.channel('admin-student-directory').on('postgres_changes',{event:'*',schema:'public',table:'student_profiles'},()=>{load()}).subscribe();return()=>{supabase?.removeChannel(channel)}},[])
 const shown=rows.filter(r=>(filter==='all'||(filter==='approved'?r.approved:!r.approved))&&[r.full_name,r.email||'',r.branch].join(' ').toLowerCase().includes(query.toLowerCase()))
 return <section className="admin-inbox admin-student-directory"><div className="admin-inbox-head"><div><span className="section-kicker">STUDENT DATABASE / ACCOUNTS</span><h2>Databaza e studentëve</h2><p>Lista e llogarive të krijuara dhe të miratuara nga administratori.</p></div><div className="admin-inbox-tools"><span className="admin-inbox-count">{rows.length} profile</span><button type="button" onClick={load}>Rifresko</button></div></div>
  <div className="admin-directory-toolbar"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Kërko me emër, email ose degë…"/><div><button type="button" className={filter==='all'?'active':''} onClick={()=>setFilter('all')}>Të gjithë</button><button type="button" className={filter==='approved'?'active':''} onClick={()=>setFilter('approved')}>Aktivë</button><button type="button" className={filter==='inactive'?'active':''} onClick={()=>setFilter('inactive')}>Jo aktivë</button></div></div>
  {loading?<p className="study-empty small">Po ngarkohet databaza…</p>:shown.length?<div className="admin-student-list">{shown.map(row=><article key={row.user_id}><span className="admin-student-avatar">{row.full_name.trim().split(/\s+/).slice(0,2).map(x=>x[0]?.toUpperCase()).join('')}</span><div><b>{row.full_name}</b><span>{row.email||'Pa email'}</span><small>{row.branch} · Viti {row.study_year} · {new Date(row.created_at).toLocaleDateString('sq-AL')}</small></div><span className={row.approved?'admin-student-status active':'admin-student-status'}>{row.approved?'AKTIV':'JO AKTIV'}</span></article>)}</div>:<p className="study-empty small">Nuk u gjetën profile në këtë kategori.</p>}
  {error&&<p className="notice error">{error}</p>}
 </section>
}
type RegistrationRequest = { id:string; auth_user_id:string; email:string; full_name:string; branch:string; study_year:number; status:'pending'|'approved'|'rejected'; created_at:string }
export function RegistrationRequests() {
 const [rows,setRows]=useState<RegistrationRequest[]>([]),[busy,setBusy]=useState<string|null>(null),[error,setError]=useState(''),[filter,setFilter]=useState<'pending'|'all'>('pending')
 async function load(){if(!supabase)return;const q=supabase.from('student_registration_requests').select('*').order('created_at',{ascending:false});const {data,error}=await (filter==='pending'?q.eq('status','pending'):q);if(error)setError(error.message);else setRows((data||[]) as RegistrationRequest[])}
 useEffect(()=>{load();if(!supabase)return;const channel=supabase.channel('admin-registration-requests').on('postgres_changes',{event:'*',schema:'public',table:'student_registration_requests'},()=>{load()}).subscribe();return()=>{supabase?.removeChannel(channel)}},[filter])
 async function review(row:RegistrationRequest,status:'approved'|'rejected'){
  if(!supabase)return;setBusy(row.id);setError('');
  try{
   const {error:reviewError}=await supabase.rpc('review_student_registration',{p_request_id:row.id,p_status:status});
   if(reviewError)throw reviewError;
   if(filter==='pending')setRows(v=>v.filter(x=>x.id!==row.id));else setRows(v=>v.map(x=>x.id===row.id?{...x,status}:x));
  }catch(e:any){setError(e.message||'Nuk u ruajt vendimi.');await load()}finally{setBusy(null)}
 }
 return <section id="admin-registrations" className="admin-inbox admin-registrations"><div className="admin-inbox-head"><div><span className="section-kicker">STUDENT ACCOUNTS / APPROVAL</span><h2>Kërkesat për regjistrim</h2><p>Shiko të dhënat e studentëve dhe prano ose refuzo profilet.</p></div><div className="admin-inbox-tools"><button type="button" onClick={()=>setFilter(v=>v==='pending'?'all':'pending')}>{filter==='pending'?'Shfaq të gjitha':'Vetëm në pritje'}</button><button type="button" onClick={load}>Rifresko</button></div></div><div className="admin-registration-list">{rows.length?rows.map(row=><article className="admin-document-row" key={row.id}><div className="admin-document-info"><b>{row.full_name}</b><span>{row.email}</span><small>{row.branch} · Viti {row.study_year} · {new Date(row.created_at).toLocaleString('sq-AL')}</small><small>Statusi: {row.status==='pending'?'Në pritje':row.status==='approved'?'Pranuar':'Refuzuar'}</small></div>{row.status==='pending'&&<div className="admin-document-actions"><button type="button" disabled={!!busy} onClick={()=>review(row,'approved')}>{busy===row.id?'Duke ruajtur…':'Prano'}</button><button type="button" className="delete-document" disabled={!!busy} onClick={()=>review(row,'rejected')}>Refuzo</button></div>}</article>):<p className="study-empty small">Nuk ka kërkesa në këtë kategori.</p>}</div>{error&&<p className="notice error">{error}</p>}</section>
}

export function AdminInbox() {
 const [conversations,setConversations]=useState<Conversation[]>([]),[selected,setSelected]=useState<string|null>(null),[messages,setMessages]=useState<ChatMessage[]>([]),[reply,setReply]=useState(''),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notificationStatus,setNotificationStatus]=useState(typeof Notification==='undefined'?'Nuk mbështetet':Notification.permission),[newMessageAlert,setNewMessageAlert]=useState('')
 useEffect(()=>{const client=supabase;if(!client)return;let live=true;const load=async()=>{const {data,error}=await client.from('chat_conversations').select('id,full_name,branch,study_year,is_guest,user_id,updated_at').order('updated_at',{ascending:false});if(!live)return;if(error)setError(error.message);else setConversations((data||[]) as Conversation[]);setLoading(false)};load();const channel=client.channel('admin-chat-inbox').on('postgres_changes',{event:'*',schema:'public',table:'chat_conversations'},load).on('postgres_changes',{event:'INSERT',schema:'public',table:'chat_messages'},payload=>{const m=payload.new as ChatMessage;if(m.conversation_id===selected){setMessages(v=>v.some(x=>x.id===m.id)?v:[...v,m]);requestAnimationFrame(()=>document.querySelector('.admin-thread-messages')?.scrollTo({top:document.querySelector('.admin-thread-messages')?.scrollHeight||0,behavior:'smooth'}))}if(m.sender_role!=='admin')setNewMessageAlert('Mesazh i ri nga një student.');void load()}).subscribe();return()=>{live=false;client.removeChannel(channel)}},[selected])
 useEffect(()=>{if(!supabase||!selected){setMessages([]);return}let live=true;setMessages([]);supabase.from('chat_messages').select('*').eq('conversation_id',selected).order('created_at').then(({data,error})=>{if(!live)return;if(error)setError(error.message);else setMessages((data||[]) as ChatMessage[])});return()=>{live=false}},[selected])
 async function sendReply(e:FormEvent){e.preventDefault();if(!supabase||!selected||!reply.trim())return;try{const {data:{session},error:sessionError}=await supabase.auth.getSession();if(sessionError)throw sessionError;if(!session?.user)throw new Error('Sesioni i administratorit ka skaduar. Hyr përsëri.');const {data,error}=await supabase.from('chat_messages').insert({conversation_id:selected,sender_id:session.user.id,sender_role:'admin',body:reply.trim()}).select('*').single();if(error)throw error;setMessages(v=>v.some(x=>x.id===data.id)?v:[...v,data as ChatMessage]);setReply('')}catch(e:any){setError(e.message||'Përgjigjja nuk u dërgua.')}}
 async function remove(m:ChatMessage){if(!supabase)return;const {error}=await supabase.from('chat_messages').update({deleted_at:new Date().toISOString(),body:null,attachment_url:null}).eq('id',m.id);if(error)setError(error.message);else setMessages(v=>v.map(x=>x.id===m.id?{...x,deleted_at:new Date().toISOString(),body:null,attachment_url:null}:x))}
 return <section id="admin-messages" className="admin-inbox">{newMessageAlert&&<div className="notice" role="status">{newMessageAlert} <button type="button" onClick={()=>setNewMessageAlert("")}>Mbyll</button></div>}<div className="admin-inbox-head"><div><span className="section-kicker">LIVE SUPPORT / MESSAGES</span><h2>Mesazhet e studentëve</h2><p>Bisedat private dhe kërkesat e studentëve.</p></div><div className="admin-inbox-tools"><span className="admin-inbox-count">{conversations.length} biseda</span><button type="button" onClick={async()=>{if(typeof Notification==='undefined'){setNotificationStatus('Nuk mbështetet');return}const p=await Notification.requestPermission();setNotificationStatus(p)}}>Aktivizo njoftimet ({notificationStatus})</button></div></div><div className="admin-inbox-layout"><aside>{loading?<p>Duke ngarkuar…</p>:conversations.length?conversations.map(c=><button key={c.id} className={selected===c.id?'active':''} onClick={()=>setSelected(c.id)}><b>{c.full_name}</b><span>{c.branch} · Viti {c.study_year}</span><small>{c.is_guest?'Vizitor':'Student i regjistruar'}</small></button>):<p>Nuk ka ende biseda.</p>}</aside><div className="admin-inbox-thread">{!selected?<p>Zgjidh një bisedë për të parë mesazhet.</p>:<><div className="admin-thread-messages">{messages.map(m=><article key={m.id} className={'chat-message '+(m.sender_role==='admin'?'from-admin':'from-student')}>{m.deleted_at?<i>Mesazhi u fshi</i>:<>{m.body&&<p>{m.body}</p>}{m.attachment_type==='audio'&&m.attachment_url&&<audio controls src={m.attachment_url}/>}<small>{m.sender_role==='admin'?'Ti':m.sender_role==='guest'?'Vizitor':'Student'} · {new Date(m.created_at).toLocaleString('sq-AL')}</small></>}{m.sender_role!=='admin'&&!m.deleted_at&&<button className="message-delete" onClick={()=>remove(m)}><Trash2 size={12}/></button>}</article>)}</div><form className="chat-compose admin-reply" onSubmit={sendReply}><input value={reply} onChange={e=>setReply(e.target.value)} placeholder="Shkruaj përgjigjen…"/><button disabled={!reply.trim()}><Send size={17}/></button></form></>}</div></div>{error&&<p className="notice error">{error}</p>}</section>
}
