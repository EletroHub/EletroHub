export type Project = {
  id: string
  title: string
  slug?: string | null
  description?: string | null
  source_url?: string | null
  demo_url?: string | null
  docs_url?: string | null
  preview_image_url?: string | null
  technologies?: string[] | null
  license_name?: string | null
  created_at?: string | null
  updated_at?: string | null
  category_names?: string[]
}
export type Category = { id: string; name: string; slug?: string | null }
