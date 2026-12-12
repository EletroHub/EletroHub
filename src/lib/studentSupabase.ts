import { createClient } from '@supabase/supabase-js'

// The publishable key is designed for browser use; RLS remains the security boundary.
// Netlify/GitHub environment variables override these project defaults when provided.
const url = import.meta.env.VITE_SUPABASE_URL || 'https://zkilgsdhlrwpwopqnede.supabase.co'
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_lHtjQf7zKHeaHsCVQczAdw_CM5wiHFF'

export const studentSupabase = url && key && !key.includes('PASTE_')
  ? createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'webvault-student-auth',
      },
    })
  : null
