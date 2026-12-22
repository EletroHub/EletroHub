export type StudentActivityType = 'page_view'|'app_open'|'app_install'|'app_download'|'login'|'subject_open'|'material_open'|'material_download'|'global_resource_open'|'global_resource_download'|'notification_received'|'notification_open'|'project_open'

export async function trackStudentActivity(
  client: any,
  eventType: StudentActivityType,
  details: { entityId?: string|null; entityTitle?: string|null; metadata?: Record<string,unknown> } = {}
) {
  try {
    if (!client) return
    const { data: { user } } = await client.auth.getUser()
    if (!user) return
    const { error } = await client.from('student_activity_events').insert({
      user_id: user.id,
      event_type: eventType,
      entity_id: details.entityId || null,
      entity_title: details.entityTitle || null,
      metadata: details.metadata || {},
    })
    if (error) console.warn('Activity tracking unavailable:', error.message)
  } catch (error) {
    console.warn('Activity tracking unavailable:', error)
  }
}

export async function trackStudentAppPresence(client: any) {
  try {
    if (!client || !(window as any).Capacitor?.isNativePlatform?.()) return
    const { data: { user } } = await client.auth.getUser()
    if (!user) return
    const installKey = 'vectorbase-install-confirmed-' + user.id
    if (!localStorage.getItem(installKey)) {
      await trackStudentActivity(client, 'app_install', { metadata: { platform: 'android', source: 'first_authenticated_app_open' } })
      localStorage.setItem(installKey, '1')
    }
    const sessionKey = 'vectorbase-app-open-' + user.id
    if (!sessionStorage.getItem(sessionKey)) {
      await trackStudentActivity(client, 'app_open', { metadata: { platform: 'android', path: window.location.pathname } })
      sessionStorage.setItem(sessionKey, '1')
    }
  } catch (error) {
    console.warn('App presence tracking unavailable:', error)
  }
}
