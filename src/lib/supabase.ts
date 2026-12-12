import { createClient } from '@supabase/supabase-js'

// Keep the existing WEBVAULT database until a deliberate migration is completed.
// Hosting environment variables may override these defaults when configured.
const url = import.meta.env.VITE_SUPABASE_URL || 'https://dipghrvabjpptxcbktqm.supabase.co'
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_P3ec9bg29EBy5vQ7nsV3yQ_aqWb7Z33'

export const isSupabaseConfigured = Boolean(url && key && !key.includes('PASTE_'))

// Admin sessions exist only in memory and are not written to browser storage.
export const supabase = isSupabaseConfigured
  ? createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'webvault-admin-auth',
      },
    })
  : null
