const CACHE='webstudentor-admin-shell-v3';
self.addEventListener('install',event=>{event.waitUntil(self.skipWaiting())});
self.addEventListener('activate',event=>{event.waitUntil(self.clients.claim())});
self.addEventListener('fetch',event=>{if(event.request.method==='GET'&&event.request.mode==='navigate'){event.respondWith(fetch(event.request))}});

self.addEventListener('push',event=>{
 let payload={title:'Njoftim i ri · Vectorbase for Engineering',body:'Ke një njoftim të ri.',target:'admin-messages'};
 if(event.data){try{payload={...payload,...event.data.json()}}catch{payload.body=event.data.text()||payload.body}}
 event.waitUntil((async()=>{
  await self.registration.showNotification(payload.title||'Vectorbase for Engineering',{
   body:payload.body||'Ke një njoftim të ri.',
   icon:'/admin-icon.svg',
   badge:'/admin-icon.svg',
   tag:payload.tag||'vectorbase-'+Date.now(),
   renotify:true,
   data:{target:payload.target||'admin-messages',conversationId:payload.conversationId||null,url:payload.url||('/admin-app#'+(payload.target||'admin-messages')+(payload.conversationId?'?conversation='+encodeURIComponent(payload.conversationId):'')),entityId:payload.entityId||payload.materialId||payload.resourceId||null,entityType:payload.entityType||null,entityTitle:payload.entityTitle||payload.title||null}
  });
  const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const client of clients)client.postMessage({type:'VECTORBASE_PUSH_RECEIVED',data:{entityId:payload.entityId||payload.materialId||payload.resourceId||null,entityType:payload.entityType||null,entityTitle:payload.entityTitle||payload.title||null}});
 })());
});

self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const data=event.notification.data||{};
 const target=data.target||'admin-messages';
 const conversation=data.conversationId?'?conversation='+encodeURIComponent(data.conversationId):'';
 const url=data.url||('/admin-app#'+target+conversation);
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const client of windows){
   if('navigate' in client)await client.navigate(url);
   if('focus' in client){await client.focus();client.postMessage({type:'ADMIN_NOTIFICATION_CLICK',target,conversationId:data.conversationId||null});client.postMessage({type:'VECTORBASE_PUSH_OPEN',data:{entityId:data.entityId||null,entityType:data.entityType||null,entityTitle:data.entityTitle||'Njoftim i ri'}});return;}
  }
  if(self.clients.openWindow)await self.clients.openWindow(url);
 })());
});
