import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { MessageCircle, Users, X, Send, UserRound, LogIn, UserPlus, LogOut, Mic, Square, Trash2, Headphones, BookOpen, Bell, GraduationCap, Layers3, Paperclip, Smile, FileText } from 'lucide-react'
import { studentSupabase } from './lib/studentSupabase'
import { PushNotifications } from '@capacitor/push-notifications'
import { supabase } from './lib/supabase'
import { trackStudentActivity, trackStudentAppPresence } from './lib/activity'

const WEB_PUSH_PUBLIC_KEY = 'BG6qZCGVfkO6NqgnO1bdldGZWDNlT6NofsyOBVUVxbvpQJV2WD0VTcSbKY1xZugigPTgH90YxFrTqFVIZg1gf94'
const STUDENT_AUTH_REDIRECT = 'https://vectorbaseforstudents.netlify.app/'
function decodePushKey(value:string):Uint8Array {
 const padding='='.repeat((4-value.length%4)%4)
 const base64=(value+padding).replace(/-/g,'+').replace(/_/g,'/')
 const raw=atob(base64)
 return Uint8Array.from(raw,c=>c.charCodeAt(0))
}


type AdminNotification = { id:string; event_type:'student_registration'|'student_message'; title:string; body:string; related_id:string|null; created_at:string; read_at:string|null }
export function AdminDashboard({onOpenMessages,onNavigate}:{onOpenMessages:(conversationId?:string)=>void;onNavigate:(section:'students'|'documents'|'projects'|'contributions'|'upload'|'global-resources')=>void}) {
 const [stats,setStats]=useState({students:0,messages:0,materials:0,projects:0})
 const [notifications,setNotifications]=useState<AdminNotification[]>([])
 const [unread,setUnread]=useState(0)
 const [noticeStatus,setNoticeStatus]=useState(typeof Notification==='undefined'?'Nuk mbështetet':Notification.permission)
 const [loading,setLoading]=useState(true),[error,setError]=useState('')
 const serviceWorkerRef=useRef<ServiceWorkerRegistration|null>(null)
 useEffect(()=>{const adminClient=supabase;if(!adminClient)return;let live=true;const restore=async()=>{const {data:{user}}=await adminClient.auth.getUser();if(!user||user.app_metadata?.role!=='admin')return;const native=(window as any).Capacitor?.isNativePlatform?.();if(native){const permission=await PushNotifications.checkPermissions();if(permission.receive!=='granted'){if(live)setNoticeStatus(permission.receive==='denied'?'Leja e njoftimeve është çaktivizuar':'Njoftimet nuk janë aktivizuar ende');return}await PushNotifications.addListener('registration',async token=>{const {error}=await adminClient.from('admin_push_subscriptions').upsert({admin_user_id:user.id,endpoint:'fcm:'+token.value,subscription:{type:'fcm',token:token.value,platform:'android'}},{onConflict:'endpoint'});if(live)setNoticeStatus(error?'Gabim në regjistrimin FCM':'Aktive në këtë pajisje')});await PushNotifications.addListener('registrationError',()=>{if(live)setNoticeStatus('Gabim FCM')});await PushNotifications.addListener('pushNotificationActionPerformed',event=>{const data=event.notification.data||{};if(data.conversationId)onOpenMessages(String(data.conversationId))});await PushNotifications.register();if(live)setNoticeStatus('Po kontrollohen njoftimet…');return}if(typeof Notification==='undefined'||!('serviceWorker' in navigator)||!('PushManager' in window)){if(live)setNoticeStatus('Nuk mbështetet');return}if(live)setNoticeStatus(Notification.permission);if(Notification.permission!=='granted')return;const registration=await navigator.serviceWorker.register('/admin-sw.js');const subscription=await registration.pushManager.getSubscription();if(!subscription)return;const {error}=await adminClient.from('admin_push_subscriptions').upsert({admin_user_id:user.id,endpoint:subscription.endpoint,subscription:subscription.toJSON()},{onConflict:'endpoint'});if(error)throw error;serviceWorkerRef.current=registration;if(live)setNoticeStatus('Aktive në këtë pajisje')};restore().catch((e:any)=>{if(live)setError(e?.message||'Nuk u rikthye gjendja e njoftimeve.')});return()=>{live=false}},[])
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
  const failure=[s,m,d,pr,n].find(x=>x.error)
  if(failure?.error){setError(failure.error.message);setLoading(false);return}
  setStats({students:s.count||0,messages:m.count||0,materials:d.count||0,projects:pr.count||0})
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
    setStats(v=>({...v,messages:v.messages+(item.event_type==='student_message'?1:0)}))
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
  const capacitor=(window as any).Capacitor
  if(capacitor?.isNativePlatform?.()){
   try{
    if(!supabase)throw new Error('Lidhja me Supabase mungon.')
    const adminSupabase=supabase
    const {data:{user},error:userError}=await adminSupabase.auth.getUser()
    if(userError)throw userError
    if(!user||user.app_metadata?.role!=='admin')throw new Error('Hyr me llogarinë e administratorit për të aktivizuar njoftimet.')
    const permission=await PushNotifications.requestPermissions()
    if(permission.receive!=='granted'){setNoticeStatus('Leja u refuzua');return}
    await PushNotifications.addListener('registration',async token=>{
     const {error:saveError}=await adminSupabase.from('admin_push_subscriptions').upsert({
      admin_user_id:user.id,
      endpoint:'fcm:'+token.value,
      subscription:{type:'fcm',token:token.value,platform:'android'}
     },{onConflict:'endpoint'})
     if(saveError){setNoticeStatus('Gabim');setError(saveError.message);return}
     setNoticeStatus('FCM u regjistrua')
     setError('')
    })
    await PushNotifications.addListener('registrationError',err=>{setNoticeStatus('Gabim FCM');setError(String((err as any)?.error||'Regjistrimi FCM dështoi.'))})
    await PushNotifications.addListener('pushNotificationActionPerformed',event=>{
     const data=event.notification.data||{}
     if(data.conversationId)onOpenMessages(String(data.conversationId))
    })
    await PushNotifications.register()
    setNoticeStatus('Duke regjistruar pajisjen…')
   }catch(error:any){setNoticeStatus('Gabim');setError(error?.message||'Nuk u aktivizuan njoftimet FCM.')}
   return
  }
  if(typeof Notification==='undefined'||!('serviceWorker' in navigator)||!('PushManager' in window)){setNoticeStatus('Nuk mbështetet');return}
  const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission()
  setNoticeStatus(permission)
  if(permission!=='granted')return
  try{
   if(!supabase)throw new Error('Lidhja me Supabase mungon.')
   serviceWorkerRef.current=await navigator.serviceWorker.register('/admin-sw.js')
   const registration=await navigator.serviceWorker.ready
   const {data:{user},error:userError}=await supabase.auth.getUser()
   if(userError)throw userError
   if(!user||user.app_metadata?.role!=='admin')throw new Error('Hyr me llogarinë e administratorit për të aktivizuar njoftimet.')
   let subscription=await registration.pushManager.getSubscription()
   if(!subscription)subscription=await registration.pushManager.subscribe({
    userVisibleOnly:true,
    applicationServerKey:decodePushKey(WEB_PUSH_PUBLIC_KEY) as BufferSource
   })
   const {error:saveError}=await supabase.from('admin_push_subscriptions').upsert({
    admin_user_id:user.id,
    endpoint:subscription.endpoint,
    subscription:subscription.toJSON()
   },{onConflict:'endpoint'})
   if(saveError)throw saveError
   serviceWorkerRef.current=registration
   await registration.showNotification('WebStudentor · Njoftimet aktive',{
    body:'Kjo pajisje u regjistrua për njoftime push.',
    icon:'/admin-icon.svg',
    badge:'/admin-icon.svg',
    tag:'webstudentor-push-ready'
   })
   setNoticeStatus('Aktive në këtë pajisje')
  }catch(error:any){
   setNoticeStatus('Gabim')
   setError(error?.message||'Nuk u regjistrua pajisja për njoftime.')
  }
 }
 return <section className="admin-dashboard">
  <div className="admin-dashboard-heading"><div><span className="section-kicker">ADMINISTRATION / OVERVIEW</span><h2>Qendra e kontrollit</h2><p>Gjendja e platformës dhe aktivitetet e fundit në një vend.</p></div><div className="admin-dashboard-actions"><span className="admin-unread"><Bell size={15}/> {unread} të palexuara</span><button type="button" onClick={enableNotifications}><Bell size={15}/> Njoftimet: {noticeStatus}</button><button type="button" onClick={refresh}>Rifresko</button></div></div>
  <div className="admin-stat-grid">
   <a href="#admin-students" onClick={e=>{e.preventDefault();onNavigate('students')}}><small>STUDENTË TË REGJISTRUAR</small><strong>{loading?'—':stats.students}</strong><span>Llogari aktive <GraduationCap size={14}/></span></a>
   <a href="#admin-messages" onClick={e=>{e.preventDefault();onOpenMessages()}}><small>MESAZHE STUDENTËSH</small><strong>{loading?'—':stats.messages}</strong><span>Hap inbox-in <MessageCircle size={14}/></span></a>
   <a href="#admin-documents" onClick={e=>{e.preventDefault();onNavigate('documents')}}><small>MATERIALE TË RUAJTURA</small><strong>{loading?'—':stats.materials}</strong><span>Menaxho dokumentet <BookOpen size={14}/></span></a>
   <a href="#admin-projects" onClick={e=>{e.preventDefault();onNavigate('projects')}}><small>PROJEKTE NË ARKIV</small><strong>{loading?'—':stats.projects}</strong><span>Hap projektet <Layers3 size={14}/></span></a>
  </div>
  <section className="admin-metrics-chart"><div><span className="section-kicker">PLATFORM SNAPSHOT</span><h3>Aktiviteti në platformë</h3></div>{[{label:'Studentë',value:stats.students},{label:'Mesazhe',value:stats.messages},{label:'Materiale',value:stats.materials},{label:'Projekte',value:stats.projects}].map(item=><div className="admin-metric-row" key={item.label}><span>{item.label}</span><div className="admin-metric-track"><i style={{width:(Math.max(4,item.value/Math.max(1,stats.students,stats.messages,stats.materials,stats.projects)*100))+'%'}}/></div><b>{item.value}</b></div>)}</section>
  <div className="admin-notification-panel"><div className="admin-notification-head"><div><span className="section-kicker">LIVE ACTIVITY / AUDIT TRAIL</span><h3>Qendra e njoftimeve</h3></div><button type="button" onClick={markAllRead} disabled={!unread}>Shëno të gjitha si të lexuara</button></div>
   {notifications.length? <div className="admin-notification-list">{notifications.map(item=><article key={item.id} className={!item.read_at?'unread':''}><span className="admin-notification-icon">{item.event_type==='student_registration'?<UserPlus size={17}/>:<MessageCircle size={17}/>}</span><div><b>{item.title}</b><p>{item.body}</p><small>{new Date(item.created_at).toLocaleString('sq-AL')}</small></div><div className="admin-notification-actions">{item.event_type==='student_registration'?<button type="button" onClick={()=>{void markRead(item.id);onNavigate('students')}}>Shiko studentët</button>:item.event_type==='student_message'?<button type="button" onClick={()=>{void markRead(item.id);onOpenMessages(item.related_id||undefined)}}>Hap bisedën</button>:String(item.event_type).includes('contribution')?<button type="button" onClick={()=>{void markRead(item.id);onNavigate('contributions')}}>Shqyrto kontributin</button>:String(item.event_type).includes('material')||String(item.event_type).includes('resource')?<button type="button" onClick={()=>{void markRead(item.id);onNavigate('documents')}}>Shiko materialin</button>:<button type="button" onClick={()=>{void markRead(item.id);onNavigate('documents')}}>Shiko njoftimin</button>}{!item.read_at&&<button type="button" onClick={()=>markRead(item.id)}>Lexuar</button>}</div></article>)}</div>:<p className="admin-empty-notifications">{loading?'Po ngarkohen aktivitetet…':'Nuk ka ende njoftime. Regjistrimet dhe mesazhet e reja do të shfaqen këtu.'}</p>}
  </div>{error&&<p className="notice error">{error}</p>}
 </section>
}

type Profile = { user_id:string; full_name:string; branch:string; study_year:number; email_notifications?:boolean; approved?:boolean; email?:string }
type Conversation = { id:string; full_name:string; branch:string; study_year:number; is_guest:boolean; user_id:string|null; updated_at:string; status?:string; email?:string|null }
type ChatMessage = { id:string; conversation_id:string; sender_id:string|null; sender_role:'student'|'admin'|'guest'; body:string|null; attachment_url:string|null; attachment_type:string|null; attachment_name?:string|null; created_at:string; deleted_at:string|null }

export function StudentFeatures({mode='home'}:{mode?:'home'|'community'|'account'}) {
 const [student,setStudent]=useState<any>(null),[profile,setProfile]=useState<Profile|null>(null)
 const [pushStatus,setPushStatus]=useState('Po kontrollohen njoftimet…')
 const pushListeners=useRef<{remove:()=>Promise<void>}[]>([])
 const notificationTrackingListeners=useRef<{remove:()=>Promise<void>}[]>([])
 useEffect(()=>{
  const client=studentSupabase
  if(!client||!student||(window as any).Capacitor?.isNativePlatform?.()!==true)return
  let live=true
  const attach=async()=>{
   try{
    const received=await PushNotifications.addListener('pushNotificationReceived',event=>{
     const data=(event as any).data||{}
     void trackStudentActivity(client,'notification_received',{entityId:data.entityId||data.materialId||data.resourceId||null,entityTitle:data.entityTitle||event.title||'Njoftim i ri',metadata:{platform:'android',entity_type:data.entityType||'study_material',resource_type:data.resourceType||null}})
    })
    const opened=await PushNotifications.addListener('pushNotificationActionPerformed',event=>{
     const data=event.notification.data as any
     void trackStudentActivity(client,'notification_open',{entityId:data?.entityId||data?.materialId||data?.resourceId||null,entityTitle:data?.entityTitle||event.notification.title||'Njoftim i ri',metadata:{platform:'android',entity_type:data?.entityType||'study_material',resource_type:data?.resourceType||null}})
     if(data?.url)window.location.href=String(data.url)
    })
    if(live)notificationTrackingListeners.current=[received,opened]
    else {await received.remove();await opened.remove()}
   }catch(error){console.warn('Notification analytics listeners unavailable:',error)}
  }
  void attach()
  return()=>{live=false;notificationTrackingListeners.current.forEach(listener=>{void listener.remove()});notificationTrackingListeners.current=[]}
 },[student?.id])
 useEffect(()=>{
  const client=studentSupabase
  if(!client||!student?.id||(window as any).Capacitor?.isNativePlatform?.()===true||!('serviceWorker' in navigator))return
  const onMessage=(event:MessageEvent)=>{
   const type=event.data?.type
   if(type!=='VECTORBASE_PUSH_RECEIVED'&&type!=='VECTORBASE_PUSH_OPEN')return
   const data=event.data.data||{}
   void trackStudentActivity(client,type==='VECTORBASE_PUSH_OPEN'?'notification_open':'notification_received',{entityId:data.entityId||null,entityTitle:data.entityTitle||'Njoftim i ri',metadata:{platform:'web',entity_type:data.entityType||'study_material'}})
  }
  navigator.serviceWorker.addEventListener('message',onMessage)
  return()=>navigator.serviceWorker.removeEventListener('message',onMessage)
 },[student?.id])
 const [authOpen,setAuthOpen]=useState(false),[authBusy,setAuthBusy]=useState(false),[authNotice,setAuthNotice]=useState('')
 const [email,setEmail]=useState(''),[password,setPassword]=useState('')
 const [authMode,setAuthMode]=useState<'login'|'register'>('login')
 const [firstName,setFirstName]=useState(''),[lastName,setLastName]=useState('')
 const [branch,setBranch]=useState('Inxhinieri Elektronike'),[studyYear,setStudyYear]=useState('1')
 const [recoveryMode,setRecoveryMode]=useState(false),[changePasswordMode,setChangePasswordMode]=useState(false),[newPassword,setNewPassword]=useState(''),[confirmNewPassword,setConfirmNewPassword]=useState('')
 const [chatOpen,setChatOpen]=useState(false),[conversation,setConversation]=useState<string|null>(null),[messages,setMessages]=useState<ChatMessage[]>([])
 const [draft,setDraft]=useState('')
 const chatFileRef=useRef<HTMLInputElement|null>(null)
 const [chatBusy,setChatBusy]=useState(false),[chatError,setChatError]=useState(''),[recording,setRecording]=useState(false)
 const [recorder,setRecorder]=useState<MediaRecorder|null>(null)
 const [groupOpen,setGroupOpen]=useState(false),[groupMessages,setGroupMessages]=useState<any[]>([]),[groupDraft,setGroupDraft]=useState(''),[groupBusy,setGroupBusy]=useState(false),[groupError,setGroupError]=useState(''),[groupEmojiOpen,setGroupEmojiOpen]=useState(false),[groupRecording,setGroupRecording]=useState(false); const groupRecorder=useRef<MediaRecorder|null>(null); const groupFileRef=useRef<HTMLInputElement|null>(null); const groupPressTimer=useRef<number|null>(null)
 const endRef=useRef<HTMLDivElement>(null)
 useEffect(()=>{const client=studentSupabase;if(!client)return;let active=true;const syncProfile=async(u:any)=>{setStudent(u||null);if(!u){setProfile(null);return}let result=await client.from('student_profiles').select('*').eq('user_id',u.id).maybeSingle();if(!result.data&&!result.error){const ensured=await client.rpc('ensure_student_profile');if(!ensured.error)result=await client.from('student_profiles').select('*').eq('user_id',u.id).maybeSingle()}if(!active)return;setProfile(result.error||!result.data?null:result.data as Profile);if(u&&(window as any).Capacitor?.isNativePlatform?.())void trackStudentAppPresence(client)};client.auth.getSession().then(({data})=>{void syncProfile(data.session?.user||null)});const {data:{subscription}}=client.auth.onAuthStateChange((event,s)=>{if(event==='PASSWORD_RECOVERY'){setRecoveryMode(true);setAuthOpen(true);setAuthNotice('Vendos një fjalëkalim të ri për llogarinë tënde.')}void syncProfile(s?.user||null)});return()=>{active=false;subscription.unsubscribe()}},[])
 useEffect(()=>{
  const client=studentSupabase
  if(!client||!student?.id||(window as any).Capacitor?.isNativePlatform?.()!==true)return
  let live=true
  const restore=async()=>{
   try{
    const permission=await PushNotifications.checkPermissions()
    if(permission.receive!=='granted')return
    await PushNotifications.createChannel({id:'student_materials',name:'Materiale të reja',description:'Njoftime për leksione, seminare dhe teza të reja.',importance:5,visibility:1,sound:'default',vibration:true})
    for(const listener of pushListeners.current)await listener.remove()
    pushListeners.current=[]
    pushListeners.current.push(await PushNotifications.addListener('registration',async token=>{
     if(!live)return
     const {error}=await client.functions.invoke('register-student-push',{body:{token:token.value}})
     if(live)setPushStatus(error?'Gabim në regjistrimin e njoftimeve: '+error.message:'Njoftimet aktive në këtë pajisje.')
    }))
    pushListeners.current.push(await PushNotifications.addListener('registrationError',error=>{
     if(live)setPushStatus('Nuk u përditësua regjistrimi FCM.')
    }))
    await PushNotifications.register()
   }catch(error){console.warn('FCM automatic restore failed:',error)}
  }
  void restore()
  return()=>{live=false;pushListeners.current.forEach(listener=>{void listener.remove()});pushListeners.current=[]}
 },[student?.id])
 async function enableStudentPush(){
  const native=(window as any).Capacitor?.isNativePlatform?.()===true
  const client=studentSupabase
  if(!client||!student?.id){setPushStatus('Hyr në llogarinë studentore për të aktivizuar njoftimet.');return}
  if(!native){
   if(typeof Notification==='undefined'||!('serviceWorker' in navigator)||!('PushManager' in window)){setPushStatus('Ky shfletues nuk mbështet njoftimet web. Përdor Chrome ose Safari të përditësuar.');return}
   setPushStatus('Po aktivizohen njoftimet web…')
   try{
    const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission()
    if(permission!=='granted'){setPushStatus('Lejo njoftimet në cilësimet e shfletuesit.');return}
    await navigator.serviceWorker.register('/admin-sw.js')
    const ready=await navigator.serviceWorker.ready
    let subscription=await ready.pushManager.getSubscription()
    if(!subscription)subscription=await ready.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodePushKey(WEB_PUSH_PUBLIC_KEY) as BufferSource})
    const {error}=await client.functions.invoke('register-student-push',{body:{subscription:subscription.toJSON(),platform:'web'}})
    if(error)throw error
    setPushStatus('Njoftimet web janë aktive në këtë pajisje.')
   }catch(error:any){setPushStatus(error?.message||'Nuk u aktivizuan njoftimet web.')}
   return
  }
  setPushStatus('Po aktivizohen njoftimet…')
  try{
   for(const listener of pushListeners.current)await listener.remove()
   pushListeners.current=[]
   let permission=await PushNotifications.checkPermissions()
   if(permission.receive==='prompt'||permission.receive==='prompt-with-rationale')permission=await PushNotifications.requestPermissions()
   if(permission.receive!=='granted'){
    setPushStatus(permission.receive==='denied'?'Lejo njoftimet te cilësimet e telefonit.':'Nuk u dha leja për njoftime.')
    return
   }
   await PushNotifications.createChannel({id:'student_materials',name:'Materiale të reja',description:'Njoftime për leksione, seminare dhe teza të reja.',importance:5,visibility:1,sound:'default',vibration:true})
   pushListeners.current.push(await PushNotifications.addListener('registration',async token=>{
    const {error}=await client.functions.invoke('register-student-push',{body:{token:token.value}})
    setPushStatus(error?'Nuk u regjistrua pajisja: '+error.message:'Njoftimet janë aktive në këtë pajisje.')
   }))
   pushListeners.current.push(await PushNotifications.addListener('registrationError',error=>{
    setPushStatus('Gabim gjatë regjistrimit: '+String((error as any)?.error||'Provo përsëri.'))
   }))

   await PushNotifications.register()
  }catch(error:any){setPushStatus(error?.message||'Nuk u aktivizuan njoftimet.')}
 }
 useEffect(()=>()=>{pushListeners.current.forEach(listener=>{void listener.remove()});pushListeners.current=[]},[])
 useEffect(()=>{endRef.current?.scrollIntoView({behavior:'smooth'})},[messages,chatOpen,groupMessages,groupOpen])
 useEffect(()=>{const client=studentSupabase;if(!client||!groupOpen)return;const channel=client.channel('student-global-group').on('postgres_changes',{event:'*',schema:'public',table:'student_group_messages'},payload=>{const row:any=payload.new;if(!row?.id)return;setGroupMessages(v=>{const index=v.findIndex(x=>x.id===row.id);if(index>=0){const copy=v.slice();copy[index]=row;return copy}return [...v,row].sort((a,b)=>a.created_at.localeCompare(b.created_at)).slice(-150)})}).subscribe();return()=>{client.removeChannel(channel)}},[groupOpen])
 useEffect(()=>{const client=studentSupabase;if(!client||!conversation)return;const channel=client.channel('student-chat-'+conversation).on('postgres_changes',{event:'*',schema:'public',table:'chat_messages',filter:'conversation_id=eq.'+conversation},payload=>{const row=payload.new as ChatMessage;if(row?.id)setMessages(v=>v.some(x=>x.id===row.id)?v:v.concat(row))}).subscribe();return()=>{client.removeChannel(channel)}},[conversation])
 async function authenticate(e:FormEvent){
  e.preventDefault();const client=studentSupabase;if(!client)return;
  const cleanEmail=email.trim().toLowerCase();setAuthBusy(true);setAuthNotice('');
  try{
   let authenticatedUser:any=null;
   let authenticatedSession:any=null;
   if(authMode==='login'){
    const signedIn=await client.auth.signInWithPassword({email:cleanEmail,password});
    if(signedIn.error)throw signedIn.error;
    authenticatedUser=signedIn.data.user;
    authenticatedSession=signedIn.data.session;
   }else{
    const fullName=(firstName.trim()+' '+lastName.trim()).trim();
    if(!firstName.trim()||!lastName.trim())throw new Error('Shkruaj emrin dhe mbiemrin.');
    const signup=await client.auth.signUp({
     email:cleanEmail,
     password,
     options:{
      emailRedirectTo:STUDENT_AUTH_REDIRECT,
      data:{full_name:fullName,branch,study_year:Number(studyYear),degree_level:'Bachelor'}
     }
    });
    if(signup.error)throw signup.error;
    if(!signup.data.session){
     setAuthNotice('Llogaria u krijua, por Supabase nuk dha sesion aktiv. Duhet të jetë OFF opsioni Confirm email në Authentication → Providers → Email.');
     return;
    }
    authenticatedUser=signup.data.user;
    authenticatedSession=signup.data.session;
   }
   if(!authenticatedUser||!authenticatedSession)throw new Error('Nuk u krijua sesioni. Provo përsëri.');
   const {error:profileError}=await client.rpc('ensure_student_profile');
   if(profileError)throw profileError;
   const {data:profileData,error:loadError}=await client.from('student_profiles').select('*').eq('user_id',authenticatedUser.id).single();
   if(loadError)throw loadError;
   setStudent(authenticatedUser);setProfile(profileData as Profile);void trackStudentActivity(client,'login',{metadata:{platform:(window as any).Capacitor?.isNativePlatform?.()?'android':'web'}});
   setAuthNotice('U identifikove me sukses. Profili yt u ruajt në databazë.');setAuthOpen(false);
  }catch(e:any){setAuthNotice(e.message||'Nuk u krye hyrja. Provo përsëri.')}
  finally{setAuthBusy(false)}
 }
 async function saveNewPassword(e:FormEvent){
  e.preventDefault();const client=studentSupabase;if(!client)return;
  if(newPassword.length<6){setAuthNotice('Fjalëkalimi duhet të ketë të paktën 6 karaktere.');return}
  if(newPassword!==confirmNewPassword){setAuthNotice('Fjalëkalimet nuk përputhen. Shkruaji njësoj në të dy fushat.');return}
  setAuthBusy(true);setAuthNotice('');
  try{
   const {error}=await client.auth.updateUser({password:newPassword});
   if(error)throw error;
   setRecoveryMode(false);setChangePasswordMode(false);setNewPassword('');setConfirmNewPassword('');setPassword('');
   setAuthNotice('Fjalëkalimi u ndryshua me sukses. Tani mund të hysh me të njëjtin email dhe fjalëkalimin e ri.');
  }catch(e:any){setAuthNotice(e.message||'Fjalëkalimi nuk u ndryshua. Hape përsëri lidhjen e emailit dhe provo sërish.')}
  finally{setAuthBusy(false)}
 }
 async function toggleEmailNotifications(){if(!studentSupabase||!student||!profile)return;const next=profile.email_notifications===false;const {error}=await studentSupabase.from('student_profiles').update({email_notifications:next}).eq('user_id',student.id);if(error){setAuthNotice(error.message);return}setProfile({...profile,email_notifications:next})}
 async function signOut(){await studentSupabase?.auth.signOut();setStudent(null);setProfile(null);setAuthOpen(false);setAuthNotice('')}
 async function openStudentGroup(){
  setGroupOpen(true);setGroupError('');setGroupBusy(true);setGroupMessages([]);
  try{
   const client=studentSupabase;if(!client)throw new Error('Lidhja me databazën mungon.');
   const {data:{session},error:sessionError}=await client.auth.getSession();if(sessionError)throw sessionError;
   const activeUser=session?.user;if(!activeUser||activeUser.is_anonymous){setGroupOpen(false);setAuthOpen(true);setAuthNotice('Hyr ose regjistrohu për t’u bashkuar me grupin e studentëve.');return}
   const {data:profileData,error:profileError}=await client.from('student_profiles').select('*').eq('user_id',activeUser.id).maybeSingle();
   if(profileError)throw profileError;if(!profileData||profileData.approved!==true)throw new Error('Grupi është i hapur për studentët me llogari aktive.');
   setStudent(activeUser);setProfile(profileData as Profile);
   const {data,error}=await client.from('student_group_messages').select('*').order('created_at',{ascending:false}).limit(150);
   if(error)throw error;setGroupMessages(((data||[]) as any[]).reverse());
  }catch(e:any){setGroupError(e?.message||'Grupi nuk u hap. Provo përsëri.')}
  finally{setGroupBusy(false)}
 }
 async function uploadChatFile(file:File,userId:string){
  if(!studentSupabase)throw new Error('Lidhja me skedarët mungon.');
  if(file.size>20*1024*1024)throw new Error('Skedari duhet të jetë maksimumi 20 MB.');
  const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
  const path='chat-attachments/'+userId+'/'+crypto.randomUUID()+'-'+safe;
  const {error}=await studentSupabase.storage.from('study-materials').upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream'});
  if(error)throw error;
  return studentSupabase.storage.from('study-materials').getPublicUrl(path).data.publicUrl;
 }
 async function sendGroupMessage(e?:FormEvent, attachment?:{url:string;type:string;name:string}){
  e?.preventDefault();const client=studentSupabase;const body=groupDraft.trim();if(!client||!student||(!body&&!attachment))return;
  setGroupBusy(true);setGroupError('');
  try{
   const {data:{user},error:userError}=await client.auth.getUser();if(userError)throw userError;if(!user)throw new Error('Sesioni ka skaduar. Hyr përsëri.');
   const payload={sender_id:user.id,sender_name:profile?.full_name||'Student',sender_role:'student',body:body||null,attachment_url:attachment?.url||null,attachment_type:attachment?.type||null,attachment_name:attachment?.name||null};
   const {data,error}=await client.from('student_group_messages').insert(payload).select('*').single();
   if(error)throw error;setGroupMessages(v=>v.some(x=>x.id===data.id)?v:[...v,data]);setGroupDraft('');setGroupEmojiOpen(false);
  }catch(e:any){setGroupError(e?.message||'Mesazhi nuk u dërgua.')}
  finally{setGroupBusy(false)}
 }
 async function sendGroupFile(file?:File){
  if(!file||!studentSupabase||!student)return;setGroupBusy(true);setGroupError('');
  try{const url=await uploadChatFile(file,student.id);await sendGroupMessage(undefined,{url,type:file.type.startsWith('audio/')?'audio':file.type.startsWith('image/')?'image':'file',name:file.name})}
  catch(e:any){setGroupError(e?.message||'Skedari nuk u ngarkua.');setGroupBusy(false)}
 }
 async function recordGroupAudio(){
  if(groupRecording){groupRecorder.current?.stop();setGroupRecording(false);return}
  try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});const chunks:BlobPart[]=[];const mr=new MediaRecorder(stream);mr.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};mr.onstop=async()=>{stream.getTracks().forEach(t=>t.stop());const blob=new Blob(chunks,{type:mr.mimeType||'audio/webm'});const file=new File([blob],'voice-message.webm',{type:blob.type});await sendGroupFile(file)};mr.start();groupRecorder.current=mr;setGroupRecording(true)}
  catch{setGroupError('Lejo mikrofonin për të dërguar mesazh zanor.')}
 }
 async function deleteGroupMessage(m:any){
  if(!studentSupabase||!student||m.sender_id!==student.id)return;
  if(!window.confirm('Ta fshijmë përgjithmonë këtë mesazh për të gjithë?'))return;
  const {error}=await studentSupabase.from('student_group_messages').delete().eq('id',m.id).eq('sender_id',student.id);
  if(error)setGroupError(error.message);else{if(m.attachment_url){const match=m.attachment_url.match(/\/storage\/v1\/object\/public\/study-materials\/(.+)$/);if(match)await studentSupabase.storage.from('study-materials').remove([decodeURIComponent(match[1])])}setGroupMessages(v=>v.filter(x=>x.id!==m.id))}
 }
 async function openChat(){
  // Hap ndërfaqen menjëherë; verifikimi i sesionit dhe ngarkimi vazhdojnë brenda saj.
  setChatError('');
  setChatOpen(true);
  setMessages([]);
  setConversation(null);
  setChatBusy(true);
  try{
   const client=studentSupabase;
   if(!client)throw new Error('Lidhja me shërbimin e mesazheve mungon. Rifresko faqen dhe provo përsëri.');
   const {data:{session},error:sessionError}=await client.auth.getSession();
   if(sessionError)throw sessionError;
   const activeUser=session?.user||null;
   if(!activeUser||activeUser.is_anonymous){
    setChatOpen(false);
    setAuthOpen(true);
    setAuthNotice('Hyr në llogarinë tënde studentore për t’i shkruar administratorit.');
    return;
   }
   const {data:profileData,error:profileError}=await client.from('student_profiles').select('*').eq('user_id',activeUser.id).maybeSingle();
   if(profileError)throw profileError;
   if(!profileData)throw new Error('Profili yt nuk u gjet. Dil dhe hyr përsëri.');
   setStudent(activeUser);
   setProfile(profileData as Profile);
   const q=await client.from('chat_conversations').select('id').eq('user_id',activeUser.id).eq('is_guest',false).eq('status','open').order('created_at',{ascending:false}).limit(1).maybeSingle();
   if(q.error)throw q.error;
   let id=q.data?.id;
   if(!id){
    const {data,error}=await client.from('chat_conversations').insert({user_id:activeUser.id,full_name:profileData.full_name,branch:profileData.branch,study_year:profileData.study_year,is_guest:false,visitor_token:null}).select('id').single();
    if(error)throw error;
    id=data.id;
   }
   setConversation(id);
   const {data,error}=await client.from('chat_messages').select('*').eq('conversation_id',id).order('created_at');
   if(error)throw error;
   setMessages((data||[]) as ChatMessage[]);
  }catch(e:any){
   setChatError(e?.message||'Nuk u hap biseda. Provo përsëri.');
  }finally{
   setChatBusy(false);
  }
 }
 async function sendMessage(e?:FormEvent, attachment?:{url:string;type:string;name:string}){e?.preventDefault();const client=studentSupabase;if(!client||!conversation||(!draft.trim()&&!attachment))return;setChatBusy(true);setChatError('');try{const {data:{user:currentUser},error:userError}=await client.auth.getUser();if(userError)throw userError;if(!currentUser)throw new Error('Sesioni yt ka skaduar. Hape përsëri chat-in.');const payload={conversation_id:conversation,sender_id:currentUser.id,sender_role:'student',body:draft.trim()||null,attachment_url:attachment?.url||null,attachment_type:attachment?.type||null,attachment_name:attachment?.name||null};const {data,error}=await client.from('chat_messages').insert(payload).select('*').single();if(error)throw error;setMessages(v=>v.some(x=>x.id===data.id)?v:[...v,data as ChatMessage]);setDraft('')}catch(e:any){setChatError(e.message||'Mesazhi nuk u dërgua.')}finally{setChatBusy(false)}}
  async function sendPrivateChatFile(file?:File){if(!file||!student||chatBusy)return;setChatBusy(true);setChatError('');try{const url=await uploadChatFile(file,student.id);setChatBusy(false);await sendMessage(undefined,{url,type:file.type.startsWith('audio/')?'audio':file.type.startsWith('image/')?'image':'file',name:file.name})}catch(e:any){setChatError(e?.message||'Skedari nuk u ngarkua.');setChatBusy(false)}}
  async function recordAudio(){if(recording){recorder?.stop();setRecording(false);return}try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});const chunks:BlobPart[]=[];const mr=new MediaRecorder(stream);mr.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};mr.onstop=async()=>{stream.getTracks().forEach(t=>t.stop());const blob=new Blob(chunks,{type:mr.mimeType||'audio/webm'});if(blob.size>5*1024*1024){setChatError('Audio është mbi 5 MB. Regjistro një mesazh më të shkurtër.');return}await sendPrivateChatFile(new File([blob],'voice-message.webm',{type:blob.type}))};mr.start();setRecorder(mr);setRecording(true)}catch{setChatError('Lejo përdorimin e mikrofonit në telefon për të dërguar audio.')}}
  async function deleteMessage(m:ChatMessage){if(!studentSupabase||!student||m.sender_id!==student.id)return;const stamp=new Date().toISOString();const {error}=await studentSupabase.from('chat_messages').update({deleted_at:stamp,body:null,attachment_url:null}).eq('id',m.id).eq('sender_id',student.id);if(!error)setMessages(v=>v.map(x=>x.id===m.id?{...x,deleted_at:stamp,body:null,attachment_url:null}:x))}
 async function closeChat(){if(recorder?.state==='recording')recorder.stop();setChatOpen(false);setConversation(null);setMessages([]);setDraft('')}
 return <>
  <section className="student-hub" data-mode={mode}><div><span className="section-kicker">STUDENT SPACE / WEB STUDENT FOR ENGINEERING</span><h2>Hapësira jote e <em>studimit.</em></h2><p>Hyr me email dhe fjalëkalim për të ruajtur bisedat dhe për të marrë njoftime.</p></div><div className="student-hub-actions">{student&&profile?<><span className="student-greeting"><UserRound size={16}/> {profile.full_name}<small>{profile.branch} · Bachelor · Viti {profile.study_year===1?'i parë':profile.study_year===2?'i dytë':'i tretë'}</small></span><label className="student-email-pref"><input type="checkbox" checked={profile.email_notifications!==false} onChange={toggleEmailNotifications}/> Email për materiale të reja</label><div className="student-push-control"><button type="button" className="student-push-toggle" onClick={()=>void enableStudentPush()}><Bell size={14}/> Aktivizo njoftimet</button><small className="student-push-status">{pushStatus}</small></div><button type="button" onClick={()=>{setRecoveryMode(false);setChangePasswordMode(true);setNewPassword('');setConfirmNewPassword('');setAuthOpen(true);setAuthNotice('Vendos fjalëkalimin e ri për llogarinë tënde.')}}>Ndrysho fjalëkalimin</button><button onClick={signOut}><LogOut size={15}/> Dil</button></>:<button className="student-login-launch" onClick={()=>setAuthOpen(true)}><LogIn size={16}/> Hyr</button>}{student&&profile&&<><button type="button" className="student-chat-launch admin-message-launch" onClick={()=>void openChat()}><MessageCircle size={17}/> Mesazh administratorit</button><button type="button" className="student-group-launch" onClick={()=>void openStudentGroup()}><Users size={17}/> Grupi i studentëve</button></>}</div></section>
  {authOpen&&<div className="student-modal-backdrop" onClick={()=>setAuthOpen(false)}><section className="student-modal" onClick={e=>e.stopPropagation()}><button className="student-modal-close" onClick={()=>setAuthOpen(false)}><X size={18}/></button><span className="section-kicker">VECTORBASE / LLOGARIA STUDENTORE</span><h2>{recoveryMode?'Rikupero fjalëkalimin':changePasswordMode?'Ndrysho fjalëkalimin':authMode==='register'?'Krijo llogari studentore':'Hyr në Vectorbase'}</h2>{recoveryMode?<div className="student-recovery-help"><p>Nëse ke harruar fjalëkalimin, kontakto administratorin që ta rivendosë llogarinë. Nuk të duhet kod personal dhe nuk dërgohet email.</p><button type="button" onClick={()=>{setRecoveryMode(false);setAuthNotice('')}}>Kthehu te hyrja</button></div>:changePasswordMode?<form onSubmit={saveNewPassword}><label>Fjalëkalimi i ri<input type="password" minLength={6} required value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="Minimumi 6 karaktere"/></label><label>Konfirmo fjalëkalimin e ri<input type="password" minLength={6} required value={confirmNewPassword} onChange={e=>setConfirmNewPassword(e.target.value)} placeholder="Shkruaje përsëri fjalëkalimin"/></label><button className="student-primary" disabled={authBusy}>{authBusy?'Duke ruajtur…':'Ruaj fjalëkalimin e ri'}</button><button type="button" onClick={()=>setChangePasswordMode(false)}>Anulo</button></form>:<><div className="student-auth-modes"><button type="button" className={authMode==='login'?'active':''} onClick={()=>{setAuthMode('login');setAuthNotice('')}}>Hyr</button><button type="button" className={authMode==='register'?'active':''} onClick={()=>{setAuthMode('register');setAuthNotice('')}}>Regjistrohu</button></div><form onSubmit={authenticate}>{authMode==='register'&&<><label>Emri<input required value={firstName} onChange={e=>setFirstName(e.target.value)} placeholder="Emri"/></label><label>Mbiemri<input required value={lastName} onChange={e=>setLastName(e.target.value)} placeholder="Mbiemri"/></label><label>Dega e inxhinierisë<select required value={branch} onChange={e=>setBranch(e.target.value)}><option>Inxhinieri Informatike</option><option>Inxhinieri Elektronike</option><option>Inxhinieri Telekomunikacioni</option><option>Inxhinieri Elektrike</option></select></label><label>Viti i studimit<select required value={studyYear} onChange={e=>setStudyYear(e.target.value)}><option value="1">Viti i parë</option><option value="2">Viti i dytë</option><option value="3">Viti i tretë</option></select></label></>}<label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="email@..."/></label><label>Fjalëkalimi<input type="password" minLength={6} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Minimumi 6 karaktere"/></label><button className="student-primary" disabled={authBusy}>{authBusy?'Duke punuar…':authMode==='register'?'Krijo llogarinë':'Hyr'}</button></form>{authMode==='login'&&<button type="button" className="student-forgot-link" onClick={()=>{setRecoveryMode(true);setChangePasswordMode(false);setAuthNotice('Kontakto administratorin për rivendosjen e fjalëkalimit.')}}>Kam harruar fjalëkalimin</button>}</>}{authNotice&&<p className="notice">{authNotice}</p>}</section></div>}
  {groupOpen&&<div className="student-group-backdrop" onClick={()=>setGroupOpen(false)}><section className="student-group-window" onClick={e=>e.stopPropagation()}><header><div className="student-group-avatar"><Users size={20}/></div><div><b>GRUPI I STUDENTËVE</b><small>Të gjitha degët · Të gjitha vitet e studimit</small></div><button type="button" onClick={()=>setGroupOpen(false)} aria-label="Mbyll grupin"><X size={19}/></button></header><div className="student-group-intro"><strong>Një universitet. Një komunitet.</strong><span>Mirë se erdhe, {profile?.full_name||'student'}! Të gjithë studentët e regjistruar mund të bisedojnë këtu.</span></div><div className="student-group-messages">{groupBusy&&!groupMessages.length?<p className="student-group-empty">Po ngarkohet grupi…</p>:groupMessages.length?groupMessages.map(m=><article key={m.id} onContextMenu={e=>{e.preventDefault();if(m.sender_id===student?.id)void deleteGroupMessage(m)}} onTouchStart={()=>{if(m.sender_id===student?.id)groupPressTimer.current=window.setTimeout(()=>void deleteGroupMessage(m),700)}} onTouchEnd={()=>{if(groupPressTimer.current)window.clearTimeout(groupPressTimer.current)}} className={'student-group-message '+(m.sender_id===student?.id?'mine':'')+(m.sender_role==='admin'?' from-admin':'')}><div className="student-group-message-meta"><b>{m.sender_role==='admin'?'Ledjan Bitri - Admin':m.sender_id===student?.id?'Ti':(m.sender_name||'Student')}</b><small>{new Date(m.created_at).toLocaleString('sq-AL',{dateStyle:'short',timeStyle:'short'})}</small></div>{m.body&&<p>{m.body}</p>}{m.attachment_type==='audio'&&m.attachment_url&&<audio controls src={m.attachment_url}/ >}{m.attachment_type==='image'&&m.attachment_url&&<a href={m.attachment_url} target="_blank" rel="noreferrer"><img className="student-chat-image" src={m.attachment_url} alt={m.attachment_name||'Foto'}/></a>}{m.attachment_type==='file'&&m.attachment_url&&<a className="student-chat-file" href={m.attachment_url} target="_blank" rel="noreferrer"><FileText size={16}/>{m.attachment_name||'Hap skedarin'}</a>}</article>):<p className="student-group-empty">Grupi sapo ka nisur. Shkruaj mesazhin e parë!</p>}<div ref={endRef}/></div><form className="student-group-compose enhanced-chat-compose" onSubmit={e=>void sendGroupMessage(e)}><input ref={groupFileRef} type="file" hidden onChange={e=>{void sendGroupFile(e.target.files?.[0]);e.currentTarget.value=''}}/><button type="button" title="Bashkëngjit skedar" onClick={()=>groupFileRef.current?.click()}><Paperclip size={18}/></button><button type="button" title="Emoji" onClick={()=>setGroupEmojiOpen(v=>!v)}><Smile size={18}/></button><button type="button" className={groupRecording?'recording':''} title="Mesazh zanor" onClick={()=>void recordGroupAudio()}>{groupRecording?<Square size={18}/>:<Mic size={18}/>}</button><textarea rows={1} maxLength={3000} value={groupDraft} onChange={e=>setGroupDraft(e.target.value)} placeholder="Shkruaj për të gjithë studentët…"/><button type="submit" disabled={groupBusy||!groupDraft.trim()}><Send size={18}/></button>{groupEmojiOpen&&<div className="chat-emoji-picker">{'😀 😍 😂 🥹 😎 👍 ❤️ 🔥 🎓 📚 💡 👏 🙌 🤝'.split(' ').map(x=><button type="button" key={x} onClick={()=>setGroupDraft(v=>v+x)}>{x}</button>)}</div>}</form>{groupError&&<p className="student-group-error">{groupError}</p>}<footer>VECTOR BASE · KOMUNITETI STUDENTOR</footer></section></div>}
  {chatOpen&&<div className="chat-window admin-message-window" role="dialog" aria-modal="true" aria-label="Mesazh administratorit"><header><div><b>MESAZHET E ADMINISTRATORIT</b><small>Bisedë private me administratorin</small></div><button type="button" onClick={closeChat} aria-label="Mbyll mesazhet"><X size={18}/></button></header>
   {!conversation?<div className="chat-start"><p>{chatBusy?'Po hapet biseda jote…':'Biseda nuk u hap.'}</p><button onClick={openChat} disabled={chatBusy}>Provo përsëri</button></div>:<><div className="chat-messages">{messages.map(m=><article key={m.id} onContextMenu={e=>{e.preventDefault();if(student&&m.sender_id===student.id&&!m.deleted_at&&window.confirm('Të fshihet mesazhi yt?'))void deleteMessage(m)}} className={'chat-message '+(m.sender_role==='admin'?'from-admin':'from-student')}>{m.deleted_at?<i>Mesazhi u fshi</i>:<>{m.body&&<p>{m.body}</p>}{m.attachment_type==='audio'&&m.attachment_url&&<audio controls src={m.attachment_url}/ >}{m.attachment_type==='image'&&m.attachment_url&&<a href={m.attachment_url} target="_blank" rel="noreferrer"><img className="student-chat-image" src={m.attachment_url} alt={m.attachment_name||'Foto'}/></a>}{m.attachment_type==='file'&&m.attachment_url&&<a className="student-chat-file" href={m.attachment_url} target="_blank" rel="noreferrer"><FileText size={16}/>{m.attachment_name||'Hap dokumentin'}</a>}<small>{new Date(m.created_at).toLocaleTimeString('sq-AL',{hour:'2-digit',minute:'2-digit'})}</small></>}{student&&m.sender_id===student.id&&!m.deleted_at&&<button className="message-delete" onClick={()=>deleteMessage(m)}><Trash2 size={12}/></button>}</article>)}<div ref={endRef}/></div><form className="chat-compose enhanced-chat-compose" onSubmit={e=>sendMessage(e)}><input ref={chatFileRef} type="file" hidden onChange={e=>{void sendPrivateChatFile(e.target.files?.[0]);e.currentTarget.value=''}}/><button type="button" title="Bashkëngjit dokument" onClick={()=>chatFileRef.current?.click()} disabled={chatBusy}><Paperclip size={17}/></button><button type="button" className={recording?'recording':''} onClick={recordAudio} title="Mesazh zanor">{recording?<Square size={17}/>:<Mic size={17}/>}</button><textarea rows={1} maxLength={2000} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Shkruaj një mesazh..." disabled={chatBusy}/><button type="submit" disabled={chatBusy||!draft.trim()}><Send size={17}/></button></form></>}
   {chatError&&<p className="chat-error">{chatError}</p>}<footer><span>Mesazhet private · WEBSTUDENTOR</span><span>Student i regjistruar</span></footer>
  </div>}
 </>
}


type AdminProject = { id:string; title:string; description:string|null; status:'pending'|'approved'|'rejected'|'archived'; repository_url:string|null; thumbnail_url:string|null; demo_url:string|null; technologies:string[]|null; stars:number; forks:number; created_at:string }
export function ProjectManagement() {
 const branches=['Inxhinieri Elektronike','Inxhinieri Informatike','Inxhinieri Telekomunikacioni','Inxhinieri Elektrike'];
 const [rows,setRows]=useState<AdminProject[]>([]),[filter,setFilter]=useState<'all'|'pending'|'approved'|'rejected'|'archived'>('all'),[query,setQuery]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState<string|null>(null),[error,setError]=useState('');
 const [showCreate,setShowCreate]=useState(false),[creating,setCreating]=useState(false),[projectFile,setProjectFile]=useState<File|null>(null),[coverFile,setCoverFile]=useState<File|null>(null),[coverPreview,setCoverPreview]=useState('');
 const [draft,setDraft]=useState({title:'',description:'',branch:branches[0],year:'1',semester:'1',subject:''});
 useEffect(()=>{if(!coverFile){setCoverPreview('');return}const url=URL.createObjectURL(coverFile);setCoverPreview(url);return()=>URL.revokeObjectURL(url)},[coverFile]);
 const load=async()=>{if(!supabase)return;setLoading(true);const {data,error}=await supabase.from('projects').select('id,title,description,status,repository_url,thumbnail_url,demo_url,technologies,stars,forks,created_at').order('created_at',{ascending:false});if(error)setError(error.message);else{setRows((data||[]) as AdminProject[]);setError('')}setLoading(false)};
 useEffect(()=>{load();if(!supabase)return;const channel=supabase.channel('admin-project-management').on('postgres_changes',{event:'*',schema:'public',table:'projects'},()=>{load()}).subscribe();return()=>{supabase?.removeChannel(channel)}},[]);
 async function uploadFile(file:File,folder:string,id:string){if(!supabase)throw new Error('Lidhja me databazën mungon.');if(file.size>50*1024*1024)throw new Error('Skedari kalon 50 MB.');const safe=file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-');const path=folder+'/'+id+'/'+crypto.randomUUID()+'-'+safe;const {error}=await supabase.storage.from('study-materials').upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream'});if(error)throw error;return supabase.storage.from('study-materials').getPublicUrl(path).data.publicUrl}
 async function createProject(e:FormEvent){e.preventDefault();if(!supabase||!draft.title.trim()||!projectFile)return;setCreating(true);setError('');const slug=draft.title.trim().toLocaleLowerCase('sq').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'-'+Date.now().toString(36);const tags=[draft.branch,'Viti '+draft.year,'Semestri '+draft.semester,draft.subject.trim()].filter(Boolean);const {data,error}=await supabase.from('projects').insert({title:draft.title.trim(),slug,description:draft.description.trim()||null,repository_url:null,demo_url:null,documentation_url:null,status:'approved',published_at:new Date().toISOString(),technologies:tags}).select('id').single();if(error){setError('Projekti nuk u krijua: '+error.message);setCreating(false);return}try{const fileUrl=await uploadFile(projectFile,'school-projects',data.id);const {error:fileError}=await supabase.from('projects').update({demo_url:fileUrl,documentation_url:fileUrl}).eq('id',data.id);if(fileError)throw fileError;if(coverFile){const coverUrl=await uploadFile(coverFile,'project-covers',data.id);const {error:coverError}=await supabase.from('projects').update({thumbnail_url:coverUrl}).eq('id',data.id);if(coverError)throw coverError}setDraft({title:'',description:'',branch:branches[0],year:'1',semester:'1',subject:''});setProjectFile(null);setCoverFile(null);setShowCreate(false);await load()}catch(err:any){setError('Projekti u krijua, por skedari nuk u ruajt plotësisht: '+(err.message||'Gabim ngarkimi.'));await load()}setCreating(false)}
 async function changeStatus(row:AdminProject,status:AdminProject['status']){if(!supabase)return;setBusy(row.id);const {error}=await supabase.from('projects').update({status,published_at:status==='approved'?new Date().toISOString():null}).eq('id',row.id);if(error)setError(error.message);else setRows(v=>v.map(x=>x.id===row.id?{...x,status}:x));setBusy(null)}
 async function deleteProject(row:AdminProject){if(!supabase||busy)return;if(!window.confirm('Ta fshijmë përgjithmonë projektin “'+row.title+'”?'))return;setBusy(row.id);const {error}=await supabase.from('projects').delete().eq('id',row.id);if(error)setError('Projekti nuk u fshi: '+error.message);else setRows(v=>v.filter(x=>x.id!==row.id));setBusy(null)}
 const shown=rows.filter(r=>(filter==='all'||r.status===filter)&&[r.title,r.description||'',...(r.technologies||[])].join(' ').toLowerCase().includes(query.toLowerCase()));
 return <section id="admin-projects" className="admin-inbox admin-project-management"><div className="admin-inbox-head"><div><span className="section-kicker">PROJECT ARCHIVE / SCHOOL WORK</span><h2>Projektet shkollore</h2><p>Publiko dhe organizo projektet sipas degës, vitit, semestrit dhe lëndës.</p></div><div className="admin-inbox-tools"><span className="admin-inbox-count">{rows.length} projekte</span><button type="button" onClick={load}>Rifresko</button></div></div>
 <div className="admin-project-create-head"><p>Ngarko projektin direkt nga pajisja jote — pa GitHub dhe pa linke.</p><button type="button" onClick={()=>setShowCreate(v=>!v)}>{showCreate?'Mbyll formularin':'＋ Shto projekt'}</button></div>
 {showCreate&&<form className="admin-project-create" onSubmit={createProject}>
 <label>Titulli i projektit<input required value={draft.title} onChange={e=>setDraft(v=>({...v,title:e.target.value}))} placeholder="Emri i projektit"/></label>
 <label className="admin-project-wide">Përshkrimi i projektit<textarea rows={3} required value={draft.description} onChange={e=>setDraft(v=>({...v,description:e.target.value}))} placeholder="Shpjego çfarë realizon projekti, si funksionon dhe çfarë problemi zgjidh…"/></label>
 <label>Dega<select value={draft.branch} onChange={e=>setDraft(v=>({...v,branch:e.target.value}))}>{branches.map(b=><option key={b}>{b}</option>)}</select></label>
 <label>Viti<select value={draft.year} onChange={e=>setDraft(v=>({...v,year:e.target.value}))}><option value="1">Viti i parë</option><option value="2">Viti i dytë</option><option value="3">Viti i tretë</option></select></label>
 <label>Semestri<select value={draft.semester} onChange={e=>setDraft(v=>({...v,semester:e.target.value}))}><option value="1">Semestri i parë</option><option value="2">Semestri i dytë</option></select></label>
 <label>Lënda<input required value={draft.subject} onChange={e=>setDraft(v=>({...v,subject:e.target.value}))} placeholder="p.sh. Fizikë 1"/></label>
 <label className="admin-project-wide">Skedari i projektit<input type="file" required onChange={e=>setProjectFile(e.target.files?.[0]||null)}/><small>PDF, Word, PowerPoint, fotografi, ZIP dhe formate të tjera · maksimumi 50 MB.</small></label>
 {projectFile&&<small className="admin-project-wide">Skedari: {projectFile.name} · {(projectFile.size/1024/1024).toFixed(1)} MB</small>}
 <label className="admin-project-wide">Foto kopertine (opsionale)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setCoverFile(e.target.files?.[0]||null)}/><small>JPG, PNG ose WebP.</small></label>{coverPreview&&<div className="admin-cover-preview"><img src={coverPreview} alt="Parapamje e kopertinës"/></div>}
 <button type="submit" disabled={creating||!projectFile}>{creating?'Duke publikuar…':'Publiko projektin'}</button></form>}
 <div className="admin-directory-toolbar"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Kërko projektin, degën, vitin ose lëndën…"/><div><button className={filter==='all'?'active':''} onClick={()=>setFilter('all')}>Të gjitha</button><button className={filter==='pending'?'active':''} onClick={()=>setFilter('pending')}>Në pritje</button><button className={filter==='approved'?'active':''} onClick={()=>setFilter('approved')}>Publikuara</button><button className={filter==='rejected'?'active':''} onClick={()=>setFilter('rejected')}>Refuzuara</button><button className={filter==='archived'?'active':''} onClick={()=>setFilter('archived')}>Arkivuara</button></div></div>
 {loading?<p className="study-empty small">Po ngarkohen projektet…</p>:shown.length?<div className="admin-project-list">{shown.map(row=><article key={row.id}><div className="admin-project-row-main">{row.thumbnail_url&&<img className="admin-project-thumb" src={row.thumbnail_url} alt={'Kopertina: '+row.title}/>}<div><b>{row.title}</b><p>{row.description||'Pa përshkrim'}</p><small>{(row.technologies||[]).join(' · ')} · {new Date(row.created_at).toLocaleDateString('sq-AL')}</small>{row.demo_url&&<a href={row.demo_url} target="_blank" rel="noreferrer">Hap skedarin e projektit ↗</a>}</div></div><div className="admin-project-actions"><span className={'admin-project-status '+row.status}>{row.status==='approved'?'PUBLIKUAR':row.status==='pending'?'NË PRITJE':row.status==='rejected'?'REFUZUAR':'ARKIVUAR'}</span>{row.status!=='approved'&&<button disabled={!!busy} onClick={()=>changeStatus(row,'approved')}>Aprovo</button>}{row.status!=='rejected'&&<button className="delete-document" disabled={!!busy} onClick={()=>changeStatus(row,'rejected')}>Refuzo</button>}{row.status!=='archived'&&<button disabled={!!busy} onClick={()=>changeStatus(row,'archived')}>Arkivo</button>}<button className="delete-document" disabled={!!busy} onClick={()=>deleteProject(row)}>{busy===row.id?'Duke fshirë…':'Fshi'}</button></div></article>)}</div>:<p className="study-empty small">Nuk ka projekte në këtë kategori.</p>}
 {error&&<p className="notice error">{error}</p>}</section>
}
type AdminStudent = { user_id:string; email:string|null; full_name:string; branch:string; study_year:number; approved:boolean; created_at:string }

export function StudentDirectory() {
 const [rows,setRows]=useState<AdminStudent[]>([]),[query,setQuery]=useState(''),[filter,setFilter]=useState<'all'|'approved'|'inactive'>('all'),[loading,setLoading]=useState(true),[error,setError]=useState(''),[deleting,setDeleting]=useState<string|null>(null),[resetStudent,setResetStudent]=useState<string|null>(null),[resetPassword,setResetPassword]=useState(''),[resetBusy,setResetBusy]=useState(false),[resetNotice,setResetNotice]=useState('')
 const load=async()=>{if(!supabase)return;setLoading(true);const {data:{user:currentUser}}=await supabase.auth.getUser();const {data,error}=await supabase.from('student_profiles').select('user_id,email,full_name,branch,study_year,approved,created_at').order('full_name',{ascending:true});if(error)setError(error.message);else{const visible=(data||[]).filter((row:any)=>!(currentUser?.app_metadata?.role==='admin'&&row.user_id===currentUser.id));setRows(visible as AdminStudent[]);setError('')}setLoading(false)}
 useEffect(()=>{load();if(!supabase)return;const channel=supabase.channel('admin-student-directory').on('postgres_changes',{event:'*',schema:'public',table:'student_profiles'},()=>{void load()}).subscribe();return()=>{supabase?.removeChannel(channel)}},[])
 const shown=rows.filter(r=>(filter==='all'||(filter==='approved'?r.approved:!r.approved))&&[r.full_name||'',r.email||'',r.branch||''].join(' ').toLowerCase().includes(query.toLowerCase()))
 async function resetStudentPassword(e:FormEvent,row:AdminStudent){
  e.preventDefault();if(!supabase||resetPassword.length<6)return;
  setResetBusy(true);setResetNotice('');
  try{
   const {data,error}=await supabase.functions.invoke('student-password-manager',{body:{action:'admin_reset',user_id:row.user_id,password:resetPassword}});
   if(error)throw error;if(data?.error)throw new Error(data.error);
   if(!data?.success)throw new Error('Serveri nuk konfirmoi rivendosjen.');
   setResetPassword('');setResetStudent(null);setResetNotice('Fjalëkalimi për '+(row.full_name||'studentin')+' u rivendos. Jepja fjalëkalimin e ri drejtpërdrejt studentit.');
  }catch(e:any){
   let message=e?.message||'Fjalëkalimi nuk u rivendos.';
   const response=e?.context;if(response&&typeof response.clone==='function'){try{const details=await response.clone().json();if(details?.error)message=details.error}catch{}}
   setResetNotice(message);
  }finally{setResetBusy(false)}
 }
 async function deleteStudent(row:AdminStudent){
  const identity=row.email?row.full_name+' ('+row.email+')':row.full_name
  if(!window.confirm('Je i sigurt që dëshiron të fshish përgjithmonë llogarinë e '+identity+'? Do të fshihen edhe të gjitha bisedat dhe mesazhet e tij. Ky veprim nuk mund të zhbëhet.'))return
  if(!supabase)return
  setDeleting(row.user_id);setError('')
  try{
   const {data,error}=await supabase.functions.invoke('delete-student-account',{body:{user_id:row.user_id}})
   if(error)throw error
   if(data?.error)throw new Error(data.error)
   if(!data?.success)throw new Error('Serveri nuk konfirmoi fshirjen e llogarisë.')
   setRows(current=>current.filter(item=>item.user_id!==row.user_id))
  }catch(e:any){let message=e?.message||'Llogaria nuk u fshi.';const response=e?.context;if(response&&typeof response.clone==='function'){try{const details=await response.clone().json();if(details?.error)message=details.error}catch{}}setError(message)}
  finally{setDeleting(null)}
 }
 return <section className="admin-inbox admin-student-directory"><div className="admin-inbox-head"><div><span className="section-kicker">STUDENT DATABASE / ACCOUNTS</span><h2>Databaza e studentëve</h2><p>Menaxho llogaritë studentore, të dhënat dhe statusin e tyre.</p></div><div className="admin-inbox-tools"><span className="admin-inbox-count">{rows.length} studentë</span><button type="button" onClick={()=>void load()}>Rifresko</button></div></div>
  <div className="admin-directory-toolbar"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Kërko me emër, email ose degë…"/><div><button type="button" className={filter==='all'?'active':''} onClick={()=>setFilter('all')}>Të gjithë</button><button type="button" className={filter==='approved'?'active':''} onClick={()=>setFilter('approved')}>Aktivë</button><button type="button" className={filter==='inactive'?'active':''} onClick={()=>setFilter('inactive')}>Jo aktivë</button></div></div>
  {loading?<p className="study-empty small">Po ngarkohet databaza…</p>:shown.length?<div className="admin-student-list">{shown.map(row=><article key={row.user_id}><span className="admin-student-avatar">{(row.full_name||'Student').trim().split(/\s+/).slice(0,2).map(x=>x[0]?.toUpperCase()).join('')}</span><div className="admin-student-details"><b>{row.full_name||'Pa emër'}</b><span>{row.email||'Pa email'}</span><small>{row.branch||'Degë e papërcaktuar'} · Bachelor · Viti {row.study_year===1?'i parë':row.study_year===2?'i dytë':row.study_year===3?'i tretë':row.study_year} · {new Date(row.created_at).toLocaleDateString('sq-AL')}</small></div><span className={row.approved?'admin-student-status active':'admin-student-status'}>{row.approved?'AKTIV':'JO AKTIV'}</span><button type="button" className="admin-reset-student" disabled={!!deleting||resetBusy} onClick={()=>{setResetStudent(v=>v===row.user_id?null:row.user_id);setResetPassword('');setResetNotice('')}}>Rivendos fjalëkalimin</button><button type="button" className="admin-delete-student" disabled={!!deleting||resetBusy} onClick={()=>void deleteStudent(row)}><Trash2 size={15}/>{deleting===row.user_id?'Duke fshirë…':'Fshi llogarinë'}</button>{resetStudent===row.user_id&&<form className="admin-reset-password-form" onSubmit={e=>void resetStudentPassword(e,row)}><label>Fjalëkalimi i ri për {row.full_name||'studentin'}<input type="text" minLength={6} required value={resetPassword} onChange={e=>setResetPassword(e.target.value)} placeholder="Minimumi 6 karaktere" autoComplete="new-password"/></label><button type="submit" disabled={resetBusy||resetPassword.length<6}>{resetBusy?'Duke rivendosur…':'Ruaj fjalëkalimin e ri'}</button><button type="button" onClick={()=>setResetStudent(null)}>Anulo</button></form>}</article>)}</div>:<p className="study-empty small">Nuk u gjetën profile në këtë kategori.</p>}
  {resetNotice&&<p className={resetNotice.includes('u rivendos')?'notice':'notice error'} role="status">{resetNotice}</p>}{error&&<p className="notice error" role="alert">{error}</p>}
 </section>
}

export function StudentAnalytics() {
 const [rows,setRows]=useState<any[]>([])
 const [profiles,setProfiles]=useState<any[]>([])
 const [deliveries,setDeliveries]=useState<any[]>([])
 const [devices,setDevices]=useState<any[]>([])
 const [query,setQuery]=useState('')
 const [filter,setFilter]=useState('all')
 const [selected,setSelected]=useState<string|null>(null)
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const load=async()=>{
  if(!supabase)return
  setLoading(true);setError('')
  const [eventsResult,profilesResult,deliveriesResult,devicesResult]=await Promise.all([
   supabase.from('student_activity_events').select('id,user_id,event_type,entity_id,entity_title,metadata,created_at').order('created_at',{ascending:false}).limit(3000),
   supabase.from('student_profiles').select('user_id,email,full_name,branch,study_year,approved,created_at').order('full_name'),
   supabase.from('student_notification_deliveries').select('id,entity_id,entity_type,entity_title,subject_title,user_id,subscription_id,status,provider_message_id,error_message,sent_at').order('sent_at',{ascending:false}).limit(5000),
   supabase.from('student_push_device_status').select('user_id,platform,first_registered_at,last_registered_at,updated_at')
  ])
  const failure=[eventsResult,profilesResult,deliveriesResult,devicesResult].find(x=>x.error)
  if(failure?.error){setError(failure.error.message);setLoading(false);return}
  setRows(eventsResult.data||[]);setProfiles(profilesResult.data||[]);setDeliveries(deliveriesResult.data||[]);setDevices(devicesResult.data||[]);setLoading(false)
 }
 useEffect(()=>{void load();const client=supabase;if(!client)return;const channel=client.channel('admin-student-intelligence').on('postgres_changes',{event:'INSERT',schema:'public',table:'student_activity_events'},()=>{void load()}).on('postgres_changes',{event:'INSERT',schema:'public',table:'student_notification_deliveries'},()=>{void load()}).on('postgres_changes',{event:'*',schema:'public',table:'student_push_device_status'},()=>{void load()}).subscribe();return()=>{void client.removeChannel(channel)}},[])
 const profileById=new Map(profiles.map(p=>[p.user_id,p]))
 const eventCount=(type:string)=>rows.filter(e=>e.event_type===type)
 const uniqueUsers=(items:any[])=>new Set(items.map(x=>x.user_id).filter(Boolean)).size
 const appOpenRows=eventCount('app_open').filter(e=>e.metadata?.platform==='android')
 const appInstallRows=eventCount('app_install')
 const appDownloadRows=eventCount('app_download')
 const loginRows=eventCount('login')
 const pushUsers=new Set(devices.map(d=>d.user_id))
 const accepted=deliveries.filter(d=>d.status==='accepted')
 const failed=deliveries.filter(d=>d.status==='failed')
 const openedRows=eventCount('notification_open')
 const openedPairs=new Set(openedRows.filter(e=>e.user_id&&e.entity_id).map(e=>e.user_id+':'+e.entity_id))
 const acceptedPairs=new Set(accepted.filter(d=>d.user_id).map(d=>d.user_id+':'+d.entity_id))
 const unopenedPairs=[...acceptedPairs].filter(k=>!openedPairs.has(k))
 const noPush=profiles.filter(p=>!pushUsers.has(p.user_id))
 const materialOpenRows=rows.filter(e=>e.event_type==='material_open'||e.event_type==='global_resource_open')
 const downloadRows=rows.filter(e=>e.event_type==='material_download'||e.event_type==='global_resource_download')
 const visible=profiles.filter(p=>{
  const text=[p.full_name||'',p.email||'',p.branch||''].join(' ').toLowerCase()
  const hasApp=appOpenRows.some(e=>e.user_id===p.user_id)||appInstallRows.some(e=>e.user_id===p.user_id)
  const hasPush=pushUsers.has(p.user_id)
  return text.includes(query.trim().toLowerCase())&&(filter==='all'||(filter==='active'?(rows.some(e=>e.user_id===p.user_id)||hasPush):filter==='app'?hasApp:filter==='no-push'?!hasPush:!rows.some(e=>e.user_id===p.user_id)))
 }).sort((a,b)=>rows.filter(e=>e.user_id===b.user_id).length-rows.filter(e=>e.user_id===a.user_id).length)
 const current=selected?profileById.get(selected):null
 const history=rows.filter(e=>e.user_id===selected)
 const studentDeliveries=deliveries.filter(d=>d.user_id===selected)
 const labels:Record<string,string>={page_view:'Vizitë në website',app_open:'Hapi aplikacionin Android',app_install:'Instalim i konfirmuar (hapja e parë)',app_download:'Klikoi shkarkimin e APK-së',login:'Hyrje në llogari',subject_open:'Hapi lëndën',material_open:'Hapi dokumentin',material_download:'Shkarkoi dokumentin',global_resource_open:'Hapi burimin e përbashkët',global_resource_download:'Shkarkoi burimin e përbashkët',notification_received:'Njoftim i shfaqur gjatë përdorimit',notification_open:'Hapi njoftimin',project_open:'Hapi projektin'}
 const format=(value:string)=>value?new Date(value).toLocaleString('sq-AL',{dateStyle:'medium',timeStyle:'short'}):'—'
 const notificationGroups=new Map<string,any>()
 deliveries.forEach(d=>{const key=d.entity_id;const g=notificationGroups.get(key)||{entity_id:key,title:d.entity_title,type:d.entity_type,accepted:new Set<string>(),failed:new Set<string>(),notRegistered:new Set<string>(),last:d.sent_at};if(d.status==='accepted')g.accepted.add(d.user_id);else if(d.status==='failed')g.failed.add(d.user_id);else g.notRegistered.add(d.user_id);if(new Date(d.sent_at)>new Date(g.last))g.last=d.sent_at;notificationGroups.set(key,g)})
 const notificationList=[...notificationGroups.values()].map(g=>({...g,opened:[...g.accepted].filter((id:string)=>openedPairs.has(id+':'+g.entity_id)).length,notOpened:[...g.accepted].filter((id:string)=>!openedPairs.has(id+':'+g.entity_id)).length})).sort((a,b)=>new Date(b.last).getTime()-new Date(a.last).getTime())
 return <section className="admin-inbox admin-analytics">
  <div className="admin-inbox-head"><div><span className="section-kicker">STUDENT INTELLIGENCE / ACTIVITY</span><h2>Statistikat e studentëve</h2><p>Dokumentet e hapura e të shkarkuara, instalimet e konfirmuara, hyrjet dhe njoftimet.</p></div><div className="admin-inbox-tools"><span className="admin-inbox-count">{profiles.length} studentë</span><button type="button" onClick={()=>void load()}>Rifresko</button></div></div>
  <div className="admin-analytics-summary">
   <article><small>STUDENTË TË REGJISTRUAR</small><strong>{profiles.length}</strong></article>
   <article><small>HAPËN APLIKACIONIN ANDROID</small><strong>{uniqueUsers(appOpenRows)}</strong></article>
   <article><small>KLIKIME SHKARKIMI APK</small><strong>{uniqueUsers(appDownloadRows)}</strong></article>
   <article><small>HYRËN NË LLOGARI</small><strong>{uniqueUsers(loginRows)}</strong></article>
   <article><small>PAJISJE ME NJOFTIME AKTIVE</small><strong>{pushUsers.size}</strong></article>
   <article><small>STUDENTË PA PAJISJE NJOFTIMESH</small><strong>{noPush.length}</strong></article>
  </div>
  <div className="admin-analytics-summary">
   <article><small>NJOFTIME TË PRANUARA NGA FCM</small><strong>{accepted.length}</strong></article>
   <article><small>NJOFTIME TË HAPURA</small><strong>{openedPairs.size}</strong></article>
   <article><small>PRANUAR, POR PA HAPJE</small><strong>{unopenedPairs.length}</strong></article>
   <article><small>DËRGIME TË DËSHTUARA</small><strong>{failed.length}</strong></article>
   <article><small>DOKUMENTE TË HAPURA</small><strong>{materialOpenRows.length}</strong></article>
   <article><small>DOKUMENTE TË SHKARKUARA</small><strong>{downloadRows.length}</strong></article>
  </div>
  <div className="admin-analytics-section"><div className="admin-inbox-head compact"><div><h3>Raporti i njoftimeve sipas materialit</h3><p>Numëron studentët unikë për çdo material, jo tokenët e pajisjeve.</p></div></div>
   {notificationList.length?<div className="admin-document-list">{notificationList.map(g=><article className="admin-document-row" key={g.entity_id}><div className="admin-document-info"><b>{g.title}</b><span>{g.type==='global_resource'?'Burim i përbashkët':'Material i lëndës'} · {format(g.last)}</span><small>Pranuar nga FCM: {g.accepted.size} · Hapën: {g.opened} · Nuk e hapën: {g.notOpened} · Dështuan: {g.failed.size} · Pa pajisje: {g.notRegistered.size}</small></div></article>)}</div>:<p className="study-empty small">Nuk ka ende regjistrime dërgimi njoftimesh. Raporti do të plotësohet për publikimet e reja pas aktivizimit të këtij sistemi.</p>}
   <p className="admin-analytics-note">“Pranuar nga FCM” do të thotë se Firebase e pranoi kërkesën e dërgimit; nuk është provë absolute që njoftimi u shfaq në telefon. “Hapur” regjistrohet kur studenti prek njoftimin.</p>
  </div>
  <div className="admin-directory-toolbar"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Kërko studentin sipas emrit ose emailit…"/><div><button type="button" className={filter==='all'?'active':''} onClick={()=>setFilter('all')}>Të gjithë</button><button type="button" className={filter==='active'?'active':''} onClick={()=>setFilter('active')}>Aktivë</button><button type="button" className={filter==='app'?'active':''} onClick={()=>setFilter('app')}>Hapën APK</button><button type="button" className={filter==='no-push'?'active':''} onClick={()=>setFilter('no-push')}>Pa njoftime</button><button type="button" className={filter==='inactive'?'active':''} onClick={()=>setFilter('inactive')}>Pa aktivitet</button></div></div>
  {loading?<p className="study-empty small">Po ngarkohen statistikat…</p>:<div className="admin-analytics-layout"><div className="admin-analytics-students">{visible.map(p=>{const userEvents=rows.filter(e=>e.user_id===p.user_id);const hasApp=appOpenRows.some(e=>e.user_id===p.user_id)||appInstallRows.some(e=>e.user_id===p.user_id);return <button type="button" key={p.user_id} className={selected===p.user_id?'active':''} onClick={()=>setSelected(p.user_id)}><span className="admin-student-avatar">{(p.full_name||'Student').split(/\s+/).slice(0,2).map((x:string)=>x[0]?.toUpperCase()).join('')}</span><span><b>{p.full_name||'Pa emër'}</b><small>{p.email||'Pa email'}</small><small>{p.branch} · Viti {p.study_year}</small><small>{hasApp?'APK e hapur': 'Pa hyrje të konfirmuar në APK'} · {pushUsers.has(p.user_id)?'Njoftimet aktive':'Pa pajisje njoftimesh'}</small></span><strong>{userEvents.length}</strong></button>})}{!visible.length&&<p className="study-empty small">Nuk u gjetën studentë.</p>}</div>
  <div className="admin-analytics-history">{current?<><div className="admin-analytics-profile"><span className="section-kicker">STUDENT PROFILE</span><h3>{current.full_name||'Pa emër'}</h3><p>{current.email||'Pa email'} · {current.branch} · Viti {current.study_year}</p><small>{current.approved?'Llogari aktive':'Llogari jo aktive'} · Regjistruar: {format(current.created_at)}</small><small>APK: {appOpenRows.some(e=>e.user_id===selected)?'E hapur në Android':'Nuk ka hapje Android të regjistruar'} · Shkarkim i regjistruar: {appDownloadRows.some(e=>e.user_id===selected)?'Po':'Nuk ka klikim të regjistruar'}</small><small>Njoftimet: {pushUsers.has(selected!)?'Pajisja e regjistruar':'Nuk ka pajisje të regjistruar'} · Dërgime të pranuara: {studentDeliveries.filter(d=>d.status==='accepted').length}</small></div>
   <h3>Dokumentet dhe aktiviteti i saktë <small>({history.length})</small></h3>{history.length?history.map(e=><article key={e.id}><span className="admin-analytics-dot"/><div><b>{labels[e.event_type]||e.event_type}</b><p>{e.entity_title||e.metadata?.path||e.metadata?.platform||'Aktivitet në platformë'}</p>{(e.metadata?.material_type||e.metadata?.resource_type||e.metadata?.subject_title)&&<small>{e.metadata?.material_type||e.metadata?.resource_type||''}{e.metadata?.subject_title?' · '+e.metadata.subject_title:''}</small>}<small>{format(e.created_at)}</small></div></article>):<p className="study-empty small">Nuk ka ende aktivitet të regjistruar për këtë student.</p>}
   <h3>Njoftimet për këtë student <small>({studentDeliveries.length})</small></h3>{studentDeliveries.length?studentDeliveries.map(d=><article key={d.id}><span className="admin-analytics-dot"/><div><b>{d.entity_title}</b><p>{d.status==='accepted'?'Firebase e pranoi dërgimin':d.status==='failed'?'Dërgimi dështoi':'Nuk kishte pajisje njoftimesh'}{openedPairs.has(current.user_id+':'+d.entity_id)?' · U hap':''}</p><small>{format(d.sent_at)}{d.error_message?' · '+d.error_message:''}</small></div></article>):<p className="study-empty small">Nuk ka ende dërgime të regjistruara.</p>}
  </>:<div className="admin-thread-empty admin-thread-placeholder"><strong>Zgjidh një student</strong><span>Shfaq dokumentet e sakta, shkarkimet, hyrjet dhe njoftimet e tij.</span></div>}</div></div>}
  {error&&<p className="notice error">{error}</p>}
  <p className="admin-analytics-note">Këto statistika regjistrohen nga momenti kur aktivizohet gjurmimi i ri. Shkarkimet e vjetra nuk mund të rikrijohen. Klikimi i APK-së numërohet vetëm kur studenti është i identifikuar; hapja e parë në Android konfirmon se aplikacioni është instaluar dhe nisur.</p>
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
 const initialConversation=new URLSearchParams(window.location.hash.split('?')[1]||'').get('conversation')
 const [conversations,setConversations]=useState<Conversation[]>([]),[selected,setSelected]=useState<string|null>(initialConversation),[messages,setMessages]=useState<ChatMessage[]>([]),[reply,setReply]=useState(''),[loading,setLoading]=useState(true),[error,setError]=useState(''),[newMessageAlert,setNewMessageAlert]=useState(''),[search,setSearch]=useState(''),[manageConversation,setManageConversation]=useState<string|null>(null)
 const longPressTimer=useRef<number|null>(null)
 const longPressTriggered=useRef(false)
 const clearLongPress=()=>{if(longPressTimer.current!==null){window.clearTimeout(longPressTimer.current);longPressTimer.current=null}}
 useEffect(()=>{const client=supabase;if(!client)return;let live=true;const load=async()=>{const {data,error}=await client.from('chat_conversations').select('id,full_name,branch,study_year,is_guest,user_id,status,updated_at').neq('status','closed').order('updated_at',{ascending:false});if(!live)return;if(error){setError(error.message);setLoading(false);return}const rows=(data||[]) as Conversation[];const ids=rows.map(row=>row.user_id).filter((id):id is string=>!!id);let enriched=rows;if(ids.length){const {data:profiles,error:profilesError}=await client.from('student_profiles').select('user_id,email,full_name,branch,study_year').in('user_id',ids);if(profilesError)setError(profilesError.message);else{const byId=new Map((profiles||[]).map((p:any)=>[p.user_id,p]));enriched=rows.map(row=>{const p=row.user_id?byId.get(row.user_id) as any:undefined;return p?{...row,full_name:p.full_name||row.full_name,email:p.email,branch:p.branch||row.branch,study_year:p.study_year||row.study_year}:row})}}if(!live)return;setConversations(enriched);if(initialConversation&&!enriched.some(row=>row.id===initialConversation))setError('Biseda e lidhur me njoftimin nuk u gjet.');setLoading(false)};void load();const channel=client.channel('admin-chat-inbox').on('postgres_changes',{event:'*',schema:'public',table:'chat_conversations'},()=>{void load()}).on('postgres_changes',{event:'INSERT',schema:'public',table:'chat_messages'},payload=>{const m=payload.new as ChatMessage;if(m.conversation_id===selected){setMessages(v=>v.some(x=>x.id===m.id)?v:[...v,m]);requestAnimationFrame(()=>{const el=document.querySelector('.admin-thread-messages');el?.scrollTo({top:el.scrollHeight,behavior:'smooth'})})}if(m.sender_role!=='admin')setNewMessageAlert('Mesazh i ri nga një student.');void load()}).subscribe();return()=>{live=false;client.removeChannel(channel)}},[selected])
 useEffect(()=>{if(!supabase||!selected){setMessages([]);return}let live=true;setMessages([]);supabase.from('chat_messages').select('*').eq('conversation_id',selected).order('created_at').then(({data,error})=>{if(!live)return;if(error)setError(error.message);else setMessages((data||[]) as ChatMessage[])});return()=>{live=false}},[selected])
 async function sendReply(e:FormEvent){e.preventDefault();if(!supabase||!selected||!reply.trim())return;try{const {data:{session},error:sessionError}=await supabase.auth.getSession();if(sessionError)throw sessionError;if(!session?.user)throw new Error('Sesioni i administratorit ka skaduar. Hyr përsëri.');const {data,error}=await supabase.from('chat_messages').insert({conversation_id:selected,sender_id:session.user.id,sender_role:'admin',body:reply.trim()}).select('*').single();if(error)throw error;setMessages(v=>v.some(x=>x.id===data.id)?v:[...v,data as ChatMessage]);setReply('')}catch(e:any){setError(e.message||'Përgjigjja nuk u dërgua.')}}
 async function remove(m:ChatMessage){if(!supabase)return;const stamp=new Date().toISOString();const {error}=await supabase.from('chat_messages').update({deleted_at:stamp,body:null,attachment_url:null}).eq('id',m.id);if(error)setError(error.message);else setMessages(v=>v.map(x=>x.id===m.id?{...x,deleted_at:stamp,body:null,attachment_url:null}:x))}
 async function clearConversation(c:Conversation){if(!supabase)return;if(!window.confirm('Të pastrohen të gjitha mesazhet dhe të mbyllet biseda me '+(c.full_name||'studentin')+'?'))return;const stamp=new Date().toISOString();const {error:messageError}=await supabase.from('chat_messages').update({deleted_at:stamp,body:null,attachment_url:null}).eq('conversation_id',c.id).is('deleted_at',null);if(messageError){setError(messageError.message);return}const {error:conversationError}=await supabase.from('chat_conversations').update({status:'closed'}).eq('id',c.id);if(conversationError){setError(conversationError.message);return}setConversations(v=>v.filter(x=>x.id!==c.id));if(selected===c.id){setSelected(null);setMessages([]);window.location.hash='admin-messages'}setManageConversation(null)}
 const filteredConversations=conversations.filter(c=>[c.full_name||'',c.email||'',c.branch||'',c.is_guest?'vizitor':'student'].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
 const current=conversations.find(c=>c.id===selected)
 const initials=(name:string)=>name.trim().split(/\s+/).slice(0,2).map(part=>part[0]?.toUpperCase()).join('')||'ST'
 return <section id="admin-messages" className={'admin-inbox '+(selected?'has-selected':'')}>{newMessageAlert&&<div className="notice" role="status">{newMessageAlert} <button type="button" onClick={()=>setNewMessageAlert('')}>Mbyll</button></div>}
  <div className="admin-inbox-head"><div><span className="section-kicker">LIVE SUPPORT / MESSAGES</span><h2>Mesazhet e studentëve</h2><p>Lista e bisedave në të majtë, biseda e zgjedhur në të djathtë.</p></div><div className="admin-inbox-tools"><span className="admin-inbox-count">{conversations.length} biseda</span></div></div>
  <div className="admin-inbox-layout">
   <aside className="admin-inbox-sidebar"><div className="admin-inbox-list-head"><strong>Studentët dhe vizitorët</strong><span>{filteredConversations.length} rezultate</span></div><input className="admin-inbox-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Kërko emër, email ose degë…"/>
    {loading?<p className="admin-thread-empty">Duke ngarkuar bisedat…</p>:filteredConversations.length?filteredConversations.map(c=><div className="admin-conversation-row" key={c.id}><button type="button" className={selected===c.id?'active':''} onPointerDown={()=>{longPressTriggered.current=false;clearLongPress();longPressTimer.current=window.setTimeout(()=>{longPressTriggered.current=true;setManageConversation(c.id)},650)}} onPointerUp={clearLongPress} onPointerLeave={clearLongPress} onPointerCancel={clearLongPress} onContextMenu={e=>{e.preventDefault();setManageConversation(c.id)}} onClick={()=>{if(longPressTriggered.current){longPressTriggered.current=false;return}setSelected(c.id);setManageConversation(null);window.location.hash='admin-messages?conversation='+encodeURIComponent(c.id);requestAnimationFrame(()=>document.querySelector('.admin-inbox-thread')?.scrollIntoView({behavior:'smooth',block:'start'}))}}><span className="admin-conversation-avatar">{initials(c.full_name||'Student')}</span><span className="admin-conversation-copy"><b>{c.full_name||'Emër i padisponueshëm'}</b><span>{c.email||(c.is_guest?'Vizitor':'Student i regjistruar')}</span><small>{c.branch||'Degë e papërcaktuar'} · Viti {c.study_year||'—'}</small><small className="admin-conversation-date">{new Date(c.updated_at).toLocaleString('sq-AL',{dateStyle:'short',timeStyle:'short'})}</small></span><span className={c.is_guest?'admin-kind guest':'admin-kind'}>{c.is_guest?'VIZITOR':'STUDENT'}</span></button>{manageConversation===c.id&&<button type="button" className="admin-clear-conversation" onClick={()=>void clearConversation(c)}>Fshi bisedën</button>}</div>):<p className="admin-thread-empty">{search?'Nuk u gjet asnjë bisedë për këtë kërkim.':'Nuk ka ende biseda.'}</p>}
   </aside>
   <div className="admin-inbox-thread">{!selected?<div className="admin-thread-empty admin-thread-placeholder"><MessageCircle size={30}/><strong>Zgjidh një student</strong><span>Biseda do të shfaqet këtu.</span></div>:<>
     <div className="admin-thread-top"><button type="button" className="admin-back-to-inbox" onClick={()=>{setSelected(null);window.location.hash='admin-messages'}}>← Kthehu te bisedat</button><span className="admin-thread-avatar">{initials(current?.full_name||'Student')}</span><div><strong>{current?.full_name||'Biseda'}</strong><small>{current?.email||'Pa email'} · {current?.branch||'Degë e papërcaktuar'} · Viti {current?.study_year||'—'} · {current?.is_guest?'Vizitor':'Student i regjistruar'}</small></div></div>
     <div className="admin-thread-messages">{messages.map(m=><article key={m.id} onContextMenu={e=>{e.preventDefault();if(!m.deleted_at&&window.confirm('Të fshihet ky mesazh?'))void remove(m)}} className={'chat-message '+(m.sender_role==='admin'?'from-admin':'from-student')}>{m.deleted_at?<i>Mesazhi u fshi</i>:<>{m.body&&<p>{m.body}</p>}{m.attachment_type==='audio'&&m.attachment_url&&<audio controls src={m.attachment_url}/>}<small>{m.sender_role==='admin'?'Ledjan Bitri - Admin':m.sender_role==='guest'?'Vizitor':'Studenti'} · {new Date(m.created_at).toLocaleString('sq-AL',{dateStyle:'short',timeStyle:'short'})}</small></>}{!m.deleted_at&&<button type="button" className="message-delete" aria-label="Fshi mesazhin" onClick={()=>void remove(m)}><Trash2 size={12}/></button>}</article>)}</div>
     <form className="chat-compose admin-reply" onSubmit={sendReply}><input value={reply} onChange={e=>setReply(e.target.value)} placeholder="Shkruaj përgjigjen…"/><button disabled={!reply.trim()}><Send size={17}/></button></form>
    </>}
   </div>
  </div>{error&&<p className="notice error" role="alert">{error}</p>}
 </section>
}


export function AdminGroup() {
 const [rows,setRows]=useState<any[]>([]),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[emojiOpen,setEmojiOpen]=useState(false),[recording,setRecording]=useState(false);
 const fileRef=useRef<HTMLInputElement|null>(null),recorder=useRef<MediaRecorder|null>(null),pressTimer=useRef<number|null>(null);
 const load=async()=>{if(!supabase)return;setBusy(true);const {data,error}=await supabase.from('student_group_messages').select('*').order('created_at',{ascending:false}).limit(250);if(error)setError(error.message);else setRows((data||[]).reverse());setBusy(false)};
 useEffect(()=>{const client=supabase;if(!client)return;void load();const channel=client.channel('admin-student-group').on('postgres_changes',{event:'*',schema:'public',table:'student_group_messages'},payload=>{const row:any=payload.new||payload.old;if(!row?.id)return;setRows(v=>{if(payload.eventType==='DELETE')return v.filter(x=>x.id!==row.id);const i=v.findIndex(x=>x.id===row.id);if(i>=0){const n=v.slice();n[i]=row;return n}return [...v,row].sort((a,b)=>a.created_at.localeCompare(b.created_at)).slice(-250)})}).subscribe();return()=>{client.removeChannel(channel)}},[]);
 async function upload(file:File){if(!supabase)throw new Error('Supabase mungon.');if(file.size>20*1024*1024)throw new Error('Skedari duhet të jetë maksimumi 20 MB.');const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error('Sesioni skadoi.');const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');const path='chat-attachments/'+user.id+'/'+crypto.randomUUID()+'-'+safe;const {error}=await supabase.storage.from('study-materials').upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream'});if(error)throw error;return supabase.storage.from('study-materials').getPublicUrl(path).data.publicUrl}
 async function send(e?:FormEvent,file?:File){e?.preventDefault();if(!supabase||(!draft.trim()&&!file)||busy)return;setBusy(true);setError('');try{const {data:{user},error:uerr}=await supabase.auth.getUser();if(uerr)throw uerr;if(!user||user.app_metadata?.role!=='admin')throw new Error('Kërkohet administratori.');let url:string|null=null,type:string|null=null,name:string|null=null;if(file){url=await upload(file);type=file.type.startsWith('audio/')?'audio':file.type.startsWith('image/')?'image':'file';name=file.name}const {data,error}=await supabase.from('student_group_messages').insert({sender_id:user.id,sender_name:'Ledjan Bitri - Admin',sender_role:'admin',body:draft.trim()||null,attachment_url:url,attachment_type:type,attachment_name:name}).select('*').single();if(error)throw error;setRows(v=>v.some(x=>x.id===data.id)?v:[...v,data]);setDraft('');setEmojiOpen(false)}catch(e:any){setError(e.message||'Mesazhi nuk u publikua.')}finally{setBusy(false)}}
 async function voice(){if(recording){recorder.current?.stop();setRecording(false);return}try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});const chunks:BlobPart[]=[];const mr=new MediaRecorder(stream);mr.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};mr.onstop=async()=>{stream.getTracks().forEach(t=>t.stop());const blob=new Blob(chunks,{type:mr.mimeType||'audio/webm'});await send(undefined,new File([blob],'voice-message.webm',{type:blob.type}))};mr.start();recorder.current=mr;setRecording(true)}catch{setError('Lejo mikrofonin për të regjistruar audio.')}}
 async function remove(row:any){if(!supabase||!window.confirm('Ta fshijmë përgjithmonë këtë mesazh për të gjithë studentët?'))return;const {error}=await supabase.from('student_group_messages').delete().eq('id',row.id);if(error){setError(error.message);return}if(row.attachment_url){const match=row.attachment_url.match(/\/storage\/v1\/object\/public\/study-materials\/(.+)$/);if(match)await supabase.storage.from('study-materials').remove([decodeURIComponent(match[1])])}setRows(v=>v.filter(x=>x.id!==row.id))}
 return <section className="admin-inbox admin-student-group"><div className="admin-inbox-head"><div><span className="section-kicker">COMMUNITY / MODERATION</span><h2>Grupi i studentëve</h2><p>Publiko njoftime, mesazhe dhe dokumente që shfaqen për çdo student.</p></div><div className="admin-inbox-tools"><span className="admin-inbox-count">{rows.length} mesazhe</span><button type="button" onClick={()=>void load()}>Rifresko</button></div></div><div className="admin-group-chat"><div className="admin-group-feed">{busy&&!rows.length?<p className="admin-thread-empty">Po ngarkohen mesazhet…</p>:rows.map(row=><article key={row.id} className={'student-group-message '+(row.sender_role==='admin'?'mine':'')} onContextMenu={e=>{e.preventDefault();void remove(row)}} onTouchStart={()=>{pressTimer.current=window.setTimeout(()=>void remove(row),750)}} onTouchEnd={()=>{if(pressTimer.current)window.clearTimeout(pressTimer.current)}}><div className="student-group-message-meta"><b>{row.sender_role==='admin'?'Ledjan Bitri - Admin':row.sender_name||'Student'}</b><small>{new Date(row.created_at).toLocaleString('sq-AL')}</small></div>{row.body&&<p>{row.body}</p>}{row.attachment_type==='audio'&&row.attachment_url&&<audio controls src={row.attachment_url}/ >}{row.attachment_type==='image'&&row.attachment_url&&<a href={row.attachment_url} target="_blank" rel="noreferrer"><img className="student-chat-image" src={row.attachment_url} alt={row.attachment_name||'Foto'}/></a>}{row.attachment_type==='file'&&row.attachment_url&&<a className="student-chat-file" href={row.attachment_url} target="_blank" rel="noreferrer"><FileText size={16}/>{row.attachment_name||'Hap dokumentin'}</a>}<button type="button" className="message-delete" onClick={()=>void remove(row)}><Trash2 size={13}/></button></article>)}</div><form className="student-group-compose enhanced-chat-compose admin-group-compose" onSubmit={e=>void send(e)}><input ref={fileRef} type="file" hidden onChange={e=>{void send(undefined,e.target.files?.[0]);e.currentTarget.value=''}}/><button type="button" title="Bashkëngjit dokument" onClick={()=>fileRef.current?.click()}><Paperclip size={18}/></button><button type="button" title="Emoji" onClick={()=>setEmojiOpen(v=>!v)}><Smile size={18}/></button><button type="button" className={recording?'recording':''} title="Mesazh zanor" onClick={()=>void voice()}>{recording?<Square size={18}/>:<Mic size={18}/>}</button><textarea rows={2} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Shkruaj një njoftim për të gjithë studentët…"/><button type="submit" disabled={busy||!draft.trim()}><Send size={18}/></button>{emojiOpen&&<div className="chat-emoji-picker">{'😀 😍 😂 🥹 😎 👍 ❤️ 🔥 🎓 📚 💡 👏 🙌 🤝'.split(' ').map(x=><button type="button" key={x} onClick={()=>setDraft(v=>v+x)}>{x}</button>)}</div>}</form></div>{error&&<p className="notice error">{error}</p>}<p className="admin-group-hint">Shtyp gjatë një mesazh për ta fshirë përgjithmonë për të gjithë.</p></section>
}
