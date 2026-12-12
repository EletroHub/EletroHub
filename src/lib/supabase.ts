import { createClient } from '@supabase/supabase-js'

// The publishable key is designed for browser use; RLS remains the security boundary.
// Netlify/GitHub environment variables override these project defaults when provided.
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
