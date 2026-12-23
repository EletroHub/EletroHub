import { studentSupabase } from './studentSupabase'

const VAPID_PUBLIC_KEY = 'BG6qZCGVfkO6NqgnO1bdldGZWDNlT6NofsyOBVUVxbvpQJV2WD0VTcSbKY1xZugigPTgH90YxFrTqFVIZg1gf94'

function applicationServerKey(value: string): Uint8Array {
  const padding = '='.repeat((4 - value.length % 4) % 4)
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  return Uint8Array.from(raw, char => char.charCodeAt(0))
}

export async function enableStudentWebPush(): Promise<void> {
  if (!studentSupabase) throw new Error('Lidhja me llogarinë studentore nuk është konfiguruar.')
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    throw new Error('Kjo pajisje ose shfletues nuk mbështet njoftimet Web Push.')
  }

  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const isInstalled = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
  if (isIOS && !isInstalled) {
    throw new Error('Në iPhone, hape faqen në Safari, zgjidh Share → Add to Home Screen dhe hape Vectorbase nga ikona e re. Pastaj aktivizo njoftimet.')
  }
  if (Notification.permission === 'denied') {
    throw new Error('Njoftimet janë bllokuar në cilësimet e shfletuesit. Lejoji te Settings dhe provo përsëri.')
  }

  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('Nuk u dha leja për njoftime.')

  const registration = await navigator.serviceWorker.register('/student-sw.js', { scope: '/' })
  const existing = await registration.pushManager.getSubscription()
  const subscription = existing || await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: applicationServerKey(VAPID_PUBLIC_KEY),
  })

  const { data: { user }, error: userError } = await studentSupabase.auth.getUser()
  if (userError || !user) throw new Error('Hyr në llogarinë studentore dhe provo përsëri.')
  const { data, error } = await studentSupabase.functions.invoke('register-student-push', {
    body: { platform: 'web', subscription: subscription.toJSON() },
  })
  if (error) throw new Error(error.message || 'Regjistrimi i pajisjes dështoi.')
  if (!data?.ok) throw new Error(data?.error || 'Pajisja nuk u regjistrua për njoftime.')
}
