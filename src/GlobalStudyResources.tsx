import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Search, BookOpen, FlaskConical, ClipboardList, GraduationCap, Download, ArrowUpRight, Trash2, UploadCloud, RefreshCw } from 'lucide-react'
import { supabase } from './lib/supabase'
import { studentSupabase } from './lib/studentSupabase'
import { uploadStorageFile } from './lib/storageUpload'
import { trackStudentActivity } from './lib/activity'

type ResourceType = 'assignment' | 'course' | 'laboratory' | 'thesis'
type GlobalResource = {
  id: string
  title: string
  description: string | null
  resource_type: ResourceType
  study_year: number
  branch: string | null
  subject_name: string | null
  academic_year: string | null
  file_url: string
  storage_path: string
  original_file_name: string
  created_at: string
}
const typeLabels: Record<ResourceType,string> = { assignment: 'Detyrë kursi', course: 'Kurs', laboratory: 'Laborator', thesis: 'Teza ndër vite' }
const typeIcons = { assignment: ClipboardList, course: BookOpen, laboratory: FlaskConical, thesis: GraduationCap }
const years = [{value:'',label:'Të gjitha vitet'},{value:'1',label:'Viti i parë'},{value:'2',label:'Viti i dytë'},{value:'3',label:'Viti i tretë'},{value:'4',label:'Viti i katërt'},{value:'5',label:'Viti i pestë'},{value:'6',label:'Viti i gjashtë'}]
const branches = ['Inxhinieri Elektronike','Inxhinieri Informatike','Inxhinieri Telekomunikacioni','Inxhinieri Elektrike']

export function GlobalStudyResources() {
  const [rows,setRows] = useState<GlobalResource[]>([])
  const [loading,setLoading] = useState(true)
  const [query,setQuery] = useState('')
  const [type,setType] = useState<'all'|ResourceType>('all')
  const [year,setYear] = useState('')
  const [branch,setBranch] = useState('')
  const [error,setError] = useState('')
  const load = async () => {
    const client = studentSupabase
    if (!client) { setLoading(false); setError('Lidhja me bibliotekën nuk është konfiguruar.'); return }
    setLoading(true); setError('')
    const {data,error:loadError} = await client.from('global_study_resources').select('id,title,description,resource_type,study_year,branch,subject_name,academic_year,file_url,storage_path,original_file_name,created_at').eq('is_published',true).order('created_at',{ascending:false})
    if (loadError) setError(loadError.message)
    else setRows((data||[]) as GlobalResource[])
    setLoading(false)
  }
  useEffect(()=>{void load()},[])
  const filtered = useMemo(()=>{
    const q=query.trim().toLocaleLowerCase('sq')
    return rows.filter(row=>(type==='all'||row.resource_type===type)&&(!year||String(row.study_year)===year)&&(!branch||row.branch===branch)&&(!q||[row.title,row.description,row.subject_name,row.branch,'viti '+row.study_year,typeLabels[row.resource_type],row.original_file_name].filter(Boolean).join(' ').toLocaleLowerCase('sq').includes(q)))
  },[rows,query,type,year,branch])
  const isImageFile = (name:string) => /\\.(png|jpe?g|webp|gif|avif)$/i.test(name)
  const downloadResource = async (row:GlobalResource) => {
    const client = studentSupabase
    if (!client) return
    const {data,error} = await client.storage.from('study-materials').createSignedUrl(row.storage_path,60,{download:row.original_file_name||row.title})
    if (error || !data?.signedUrl) {
      setError(error?.message||'Skedari nuk mund të shkarkohet tani.')
      return
    }
    void trackStudentActivity(studentSupabase,'global_resource_download',{entityId:row.id,entityTitle:row.title,metadata:{resource_type:row.resource_type,subject_title:row.subject_name}})
    const link=document.createElement('a')
    link.href=data.signedUrl
    link.download=row.original_file_name||row.title
    document.body.appendChild(link)
    link.click()
    link.remove()
  }
  return <section className="global-resources" id="global-study-resources">
    <div className="global-resources-heading"><div><span className="section-kicker">OPEN ACADEMIC ARCHIVE / ALL YEARS</span><h2>Detyra, kurse, laboratorë &amp; <em>teza ndër vite.</em></h2><p>Një arkiv i përbashkët për të gjitha vitet, përfshirë tezat e viteve të kaluara. Kërko sipas emrit, vitit, degës ose llojit.</p></div><span className="global-resources-count"><b>{loading?'—':filtered.length.toString().padStart(2,'0')}</b><small>REZULTATE</small></span></div>
    <div className="global-resource-toolbar">
      <label className="global-resource-search"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="P.sh. laborator viti i tretë…"/></label>
      <select value={type} onChange={e=>setType(e.target.value as any)} aria-label="Lloji i materialit"><option value="all">Të gjitha kategoritë</option><option value="assignment">Detyra kursi</option><option value="course">Kurse</option><option value="laboratory">Laboratorë</option><option value="thesis">Teza ndër vite</option></select>
      <select value={year} onChange={e=>setYear(e.target.value)} aria-label="Viti i studimit">{years.map(y=><option key={y.value} value={y.value}>{y.label}</option>)}</select>
      <select value={branch} onChange={e=>setBranch(e.target.value)} aria-label="Dega"><option value="">Të gjitha degët</option>{branches.map(b=><option key={b}>{b}</option>)}</select>
    </div>
    {error&&<p className="notice error">{error}</p>}
    {loading?<p className="study-empty">Duke ngarkuar arkivin…</p>:filtered.length?<div className="global-resource-grid">{filtered.map(row=>{const Icon=typeIcons[row.resource_type];const image=isImageFile(row.original_file_name||row.file_url);return <article className="global-resource-card" key={row.id}><div className="global-resource-card-top"><span className="global-resource-icon"><Icon size={20}/></span><span className="global-resource-type">{typeLabels[row.resource_type]}</span></div><h3>{row.title}</h3>{row.description&&<p>{row.description}</p>}<div className="global-resource-meta"><span>Viti {row.study_year}</span>{row.branch&&<span>{row.branch}</span>}{row.subject_name&&<span>{row.subject_name}</span>}{row.academic_year&&<span>{row.academic_year}</span>}</div>{image&&<img className="global-resource-thumbnail" src={row.file_url} alt={'Pamje paraprake: '+row.title} loading="lazy"/>}<small className="global-resource-file">{row.original_file_name}</small><div className="global-resource-actions"><button type="button" className="global-resource-open global-resource-download" onClick={()=>void downloadResource(row)}>Shkarko dokumentin <Download size={16}/></button></div></article>})}</div>:<div className="study-empty"><h3>Nuk u gjetën materiale</h3><p>Ndrysho fjalët e kërkimit ose filtrat. Arkivi përfshin materialet e të gjitha viteve.</p></div>}
  </section>
}

export function AdminGlobalResources() {
  const [rows,setRows] = useState<GlobalResource[]>([])
  const [loading,setLoading] = useState(true)
  const [busy,setBusy] = useState(false)
  const [deleting,setDeleting] = useState<string|null>(null)
  const [title,setTitle] = useState('')
  const [description,setDescription] = useState('')
  const [type,setType] = useState<ResourceType>('assignment')
  const [year,setYear] = useState('1')
  const [branch,setBranch] = useState('')
  const [subject,setSubject] = useState('')
  const [academicYear,setAcademicYear] = useState('2026–2027')
  const [files,setFiles] = useState<File[]>([])
  const [notice,setNotice] = useState('')
  const load = async () => {
    if (!supabase) { setLoading(false); return }
    setLoading(true)
    const {data,error} = await supabase.from('global_study_resources').select('*').order('created_at',{ascending:false})
    if (error) setNotice('Nuk u lexuan materialet: '+error.message)
    else setRows((data||[]) as GlobalResource[])
    setLoading(false)
  }
  useEffect(()=>{void load()},[])
  const publish = async(e:FormEvent) => {
    e.preventDefault()
    if (!supabase||!title.trim()||!files.length) return
    const {data:{user},error:userError} = await supabase.auth.getUser()
    if (userError||!user||user.app_metadata?.role!=='admin') { setNotice('Hyr me llogarinë e administratorit.'); return }
    setBusy(true);setNotice('')
    let success=0
    const errors:string[]=[]
    for (const file of files) {
      if (file.size>50*1024*1024) { errors.push(file.name+': kalon kufirin 50 MB'); continue }
      const safe=file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/-+/g,'-')
      const path='global-resources/'+year+'/'+type+'/'+crypto.randomUUID()+'-'+safe
      try {
        await uploadStorageFile(supabase,'study-materials',path,file)
        const url=supabase.storage.from('study-materials').getPublicUrl(path).data.publicUrl
        const {error:insertError}=await supabase.from('global_study_resources').insert({title:title.trim(),description:description.trim()||null,resource_type:type,study_year:Number(year),branch:branch||null,subject_name:subject.trim()||null,academic_year:academicYear.trim()||null,file_url:url,storage_path:path,original_file_name:file.name,created_by:user.id,is_published:true})
        if (insertError) { await supabase.storage.from('study-materials').remove([path]); throw insertError }
        success++
      } catch(err:any) { errors.push(file.name+': '+(err?.message||'Gabim gjatë publikimit.')) }
    }
    setNotice(success+' skedarë u publikuan.'+(errors.length?' Probleme: '+errors.join(' | '):''))
    if (success) { setTitle('');setDescription('');setSubject('');setFiles([]);const input=document.getElementById('global-resource-files') as HTMLInputElement|null;if(input)input.value='';await load() }
    setBusy(false)
  }
  const remove = async(row:GlobalResource) => {
    if (!supabase||!window.confirm('Të fshihet “'+row.title+'” nga arkivi?')) return
    setDeleting(row.id);setNotice('')
    const {error}=await supabase.from('global_study_resources').delete().eq('id',row.id)
    if (error) setNotice('Nuk u fshi materiali: '+error.message)
    else { if(row.storage_path) await supabase.storage.from('study-materials').remove([row.storage_path]);setRows(v=>v.filter(x=>x.id!==row.id));setNotice('Materiali u fshi.') }
    setDeleting(null)
  }
  return <div className="admin-global-resources">
    <section className="admin-global-resource-form">
      <div className="admin-global-resource-heading"><div><span className="section-kicker">SHARED ACADEMIC ARCHIVE / ALL YEARS</span><h2>Publiko detyra, kurse, laboratorë &amp; teza ndër vite</h2><p>Çdo material publikohet në të njëjtin arkiv. Për tezat, zgjidh “Teza ndër vite” dhe plotëso vitin akademik, degën dhe vitin e studimit.</p></div><UploadCloud size={28}/></div>
      <form onSubmit={publish}>
        <div className="admin-fields">
          <label>Lloji<select value={type} onChange={e=>setType(e.target.value as ResourceType)}><option value="assignment">Detyrë kursi</option><option value="course">Kurs</option><option value="laboratory">Laborator</option><option value="thesis">Teza ndër vite</option></select></label>
          <label>Viti që etiketon materialin<select value={year} onChange={e=>setYear(e.target.value)}>{years.filter(y=>y.value).map(y=><option key={y.value} value={y.value}>{y.label}</option>)}</select></label>
          <label className="admin-wide">Emri i materialit<input required maxLength={180} value={title} onChange={e=>setTitle(e.target.value)} placeholder="P.sh. Laborator i Elektronikës Analogjike"/></label>
          <label>Dega (opsionale)<select value={branch} onChange={e=>setBranch(e.target.value)}><option value="">Të gjitha degët</option>{branches.map(b=><option key={b}>{b}</option>)}</select></label>
          <label>Lënda (opsionale)<input value={subject} onChange={e=>setSubject(e.target.value)} placeholder="P.sh. Elektronikë"/></label>
          <label>Viti akademik<input value={academicYear} onChange={e=>setAcademicYear(e.target.value)} placeholder="2026–2027"/></label>
          <label className="admin-wide">Përshkrimi (opsional)<textarea rows={2} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Përshkrim i shkurtër…"/></label>
          <label className="admin-wide file-picker">Skedarët — të gjitha formatet<input id="global-resource-files" type="file" multiple onChange={e=>setFiles(Array.from(e.target.files||[]))}/><small>{files.length?files.map(f=>f.name).join(' · '):'PDF · Word · PowerPoint · Excel · PNG · JPG · ZIP · TXT dhe formate të tjera · deri në 50 MB për skedar'}</small></label>
        </div>
        <button type="submit" disabled={busy||!title.trim()||!files.length}>{busy?'Duke publikuar…':'Ngarko dhe publiko'}</button>
      </form>
      {notice&&<p className={notice.startsWith('Nuk')||notice.includes('Probleme:')?'notice error':'notice'}>{notice}</p>}
    </section>
    <section className="admin-global-resource-list"><div className="admin-global-resource-list-head"><div><span className="section-kicker">PUBLISHED RESOURCES</span><h3>Arkivi i publikuar</h3></div><button type="button" onClick={()=>void load()}><RefreshCw size={15}/> Rifresko</button></div>
      {loading?<p className="study-empty">Duke ngarkuar…</p>:rows.length?rows.map(row=><article className="admin-global-resource-row" key={row.id}><div><b>{row.title}</b><span>{typeLabels[row.resource_type]} · Viti {row.study_year} · {row.branch||'Të gjitha degët'}{row.subject_name?' · '+row.subject_name:''}</span><small>{row.original_file_name}</small></div><div className="admin-global-resource-actions"><a href={row.file_url} target="_blank" rel="noreferrer">Hap</a><button type="button" disabled={!!deleting} onClick={()=>void remove(row)}><Trash2 size={15}/>{deleting===row.id?'Duke fshirë…':'Fshi'}</button></div></article>):<p className="study-empty">Nuk ka ende materiale në këtë arkiv.</p>}
    </section>
  </div>
}
