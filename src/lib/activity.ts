export type StudentActivityType = 'page_view'|'app_open'|'login'|'subject_open'|'material_open'|'material_download'|'project_open'

export async function trackStudentActivity(
  client: any,
  eventType: StudentActivityType,
  details: { entityId?: string|null; entityTitle?: string|null; metadata?: Record<string,unknown> } = {}
) {
  try {
    if (!client) return
    const { data: { user } } = await client.auth.getUser()
    const { error } = await client.from('student_activity_events').insert({
      user_id: user?.id || null,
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
