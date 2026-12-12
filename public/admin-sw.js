const CACHE='webstudentor-admin-shell-v2';
self.addEventListener('install',event=>{self.skipWaiting()});
self.addEventListener('activate',event=>{event.waitUntil(self.clients.claim())});
self.addEventListener('fetch',event=>{if(event.request.method==='GET'&&event.request.mode==='navigate'){event.respondWith(fetch(event.request))}});
self.addEventListener('notificationclick',event=>{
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