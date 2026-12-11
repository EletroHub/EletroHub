import { supabase } from './supabase'
import type { Project } from '../types'

export async function getApprovedProjects(): Promise<Project[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('projects')
    .select('id,title,slug,description,source_url:repository_url,demo_url,docs_url:documentation_url,preview_image_url:thumbnail_url,technologies,license_name,created_at,updated_at,project_categories(categories(name))')
    .eq('status', 'approved')
    .order('updated_at', { ascending: false })
    .limit(100)
  if (error) throw error
  return (data ?? []).map((row: any) => ({ ...row, category_names: (row.project_categories ?? []).map((x: any) => x.categories?.name).filter(Boolean) })) as Project[]
}
