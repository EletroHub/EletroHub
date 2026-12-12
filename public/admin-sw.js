const CACHE='webstudentor-admin-shell-v2';
self.addEventListener('install',event=>{self.skipWaiting()});
self.addEventListener('activate',event=>{event.waitUntil(self.clients.claim())});
self.addEventListener('fetch',event=>{if(event.request.method==='GET'&&event.request.mode==='navigate'){event.respondWith(fetch(event.request))}});

self.addEventListener('push',event=>{
 let payload={title:'Mesazh i ri në WebStudentor',body:'Një student të ka dërguar një mesazh.',target:'admin-messages'};
 if(event.data){try{payload={...payload,...event.data.json()}}catch{payload.body=event.data.text()||payload.body}}
 event.waitUntil(self.registration.showNotification(payload.title||'WebStudentor',{
  body:payload.body||'Ke një njoftim të ri.',
  icon:'/admin-icon.svg',
  badge:'/admin-icon.svg',
  tag:payload.tag||'webstudentor-'+Date.now(),
  renotify:true,
  data:{target:payload.target||'admin-messages',url:payload.url||'/admin-app#admin-messages'}
 }));
});
\nself.addEventListener('notificationclick',event=>{
 event.notification.close();
 const target=event.notification.data?.target||'admin-messages';
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const client of windows){
   if('focus' in client){await client.focus();client.postMessage({type:'ADMIN_NOTIFICATION_CLICK',target});return;}
  }
  if(self.clients.openWindow)await self.clients.openWindow('/admin-app#'+target);
 })());
});