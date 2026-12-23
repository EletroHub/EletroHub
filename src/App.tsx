import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Routes, Route, Link, NavLink, useParams, useLocation } from 'react-router-dom'
import { ArrowUpRight, ArrowDownRight, Search, Layers3, Github, ExternalLink, BookOpen, LogIn, LogOut, RefreshCw, Sparkles, Globe2, Code2, Orbit, GraduationCap, MoreVertical, Download, CheckCircle2, Menu, X, Home as HomeIcon, FolderOpen, PlusCircle, Users, UserCircle, Settings, Bell, Wrench, ClipboardList, ChevronRight, Zap, Radio, Cpu, Calculator, MessageCircle, Mail, FileText, UploadCloud, Clock, Trash2 } from 'lucide-react'
import { supabase, isSupabaseConfigured } from './lib/supabase'
import { studentSupabase } from './lib/studentSupabase'
import { trackStudentActivity } from './lib/activity'
import { uploadStorageFile } from './lib/storageUpload'
import { App as CapacitorApp } from '@capacitor/app'
import { getApprovedProjects } from './lib/projects'
import type { Project } from './types'
import { StudentFeatures, AdminInbox, AdminDashboard, StudentDirectory, ProjectManagement, AdminGroup, StudentAnalytics } from './StudentFeatures'
import { GlobalStudyResources, AdminGlobalResources } from './GlobalStudyResources'

const categories = ['Të gjitha', 'Portofol', 'E-commerce', 'Dashboard', 'Landing page', 'Blog', 'SaaS']


function StudentAppInstallButton({compact=false}:{compact?:boolean}) {
  const apkUrl='https://github.com/EletroHub/EletroHub/releases/download/student-apk/Vectorbase-Student.apk'
  const downloadAndroid=()=>{
    void trackStudentActivity(studentSupabase,'app_download',{metadata:{platform:'android',source:'website'}})
    window.location.href=apkUrl
  }
  const installIOS=()=>{
    window.alert('Për iPhone: hape Vectorbase në Safari → shtyp Share (ikona e katrorit me shigjetë) → Add to Home Screen / Shto në ekranin kryesor → Add. Pastaj hape nga ikona e re. Ky është instalimi web (PWA), jo shkarkim IPA nga App Store.')
  }
  return <div className={compact?'student-install-wrap compact':'student-install-wrap'}>
    <a className="student-install-button" href={apkUrl} onClick={e=>{e.preventDefault();downloadAndroid()}}>
      <Download size={16}/>
      {compact?'Android':'Shkarko në Android'}
    </a>
    <button type="button" className="student-install-button student-install-ios" onClick={installIOS}>
      <Download size={16}/>
      {compact?'iPhone / iOS':'Instalo në iPhone / iOS'}
    </button>
    {!compact&&<small className="student-install-message" role="note">Android: shkarko APK-në dhe instaloje. iPhone: përdor Safari dhe shtoje faqen në ekranin kryesor. Për njoftimet në iPhone, hape nga ikona dhe lejo njoftimet.</small>}
  </div>
}

function Header() {
  return <header className="header">
    <Link to="/" className="brand"><span className="brand-mark"><Layers3 size={19}/></span><span>VECTORBASE <span className="brand-light">FOR ENGINEERING</span></span></Link>
    <nav className="site-navigation"><NavLink to="/">Eksploro</NavLink><a href="/#categories">Kategoritë</a><a href="/#about">Rreth nesh</a><details className="site-more-menu"><summary aria-label="Më shumë"><MoreVertical size={19}/></summary><div className="site-more-popover"><Link to="/admin"><LogIn size={15}/> Hyrja e administratorit</Link></div></details><StudentAppInstallButton compact/></nav>
    
  </header>
}
function Footer() {
  return <footer id="about" className="footer">
    <div className="footer-main">
      <div className="footer-brand"><Link to="/" className="brand"><span className="brand-mark"><Layers3 size={18}/></span><span>WEB STUDENT <span className="brand-light">FOR ENGINEERING</span></span></Link><p>Njohuri që frymëzojnë, ide që transformojnë.<br/>Mëso. Krijo. Inovo.</p></div>
      <div className="footer-links"><span className="footer-label">PLATFORMA</span><a href="/#categories">Koleksioni</a></div>
      <div className="footer-links"><span className="footer-label">KONCEPTI</span><span>Projekte të kuruara</span><span>Burime të hapura</span></div>
    </div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} VECTORBASE FOR ENGINEERING</span><span className="ownership">Created by <b>Ledjan Bitri</b> &amp; <b>Klodjan Kopaçi</b>. All rights reserved.</span><span className="footer-status"><i/> PLATFORM ONLINE</span></div>
  </footer>
}
function Card({p,index,onOpen}:{p:Project;index:number;onOpen?:()=>void}) {
  const handleOpen=(e:React.MouseEvent)=>{if(onOpen){e.preventDefault();onOpen()}}
  return <article className="card" style={{animationDelay: `${index*70}ms`}}>
    <Link to={'/project/'+(p.slug||p.id)} className="preview" onClick={handleOpen}>
      {p.preview_image_url?<img src={p.preview_image_url} alt={p.title}/>:<div className="preview-art"><span className="preview-orbit"/><span className="preview-code"><Code2 size={30}/></span><small>WEB STUDENT FOR ENGINEERING / PROJECT</small></div>}
      <span className="preview-open"><ArrowUpRight size={17}/></span>
    </Link>
    <div className="card-content"><div className="card-meta"><small>{p.license_name||'Licenca e pakonfirmuar'}</small><span>#{String(index+1).padStart(3,'0')}</span></div>
      <h3><Link to={'/project/'+(p.slug||p.id)} onClick={handleOpen}>{p.title}</Link></h3><p>{p.description||'Përshkrimi nuk është shtuar ende.'}</p>
      <div className="tags">{(p.technologies||[]).slice(0,4).map(t=><span key={t}>{t}</span>)}</div>
      <Link className="more" to={'/project/'+(p.slug||p.id)} onClick={handleOpen}>Shiko projektin <ArrowUpRight size={15}/></Link>
    </div>
  </article>
}

type StudySubject = { id: string; name: string; semester: number; sort_order: number; branch: string; study_year: number }
type CoverConfig = { color1?: string; color2?: string; accent?: string; shape?: 'cube'|'sphere'|'triangle'|'orbit'; symbol?: string; pattern?: 'grid'|'dots'|'lines'|'none' }
type StudyMaterial = { id: string; subject_id: string; title: string; material_type: 'lecture'|'seminar'|'exam'; description: string|null; file_url: string|null; academic_year: string|null; original_file_name?: string|null; cover_config?: CoverConfig|null }
type AdminMaterial = StudyMaterial & { storage_path: string|null; original_file_name: string|null; created_at: string }

const defaultAdminSubjects: StudySubject[] = [
  {id:'d24bb005-1fd2-4660-9c4a-d517a77480d4',name:'Fizikë 1',semester:1,sort_order:1,branch:'Inxhinieri Elektronike',study_year:1},
  {id:'ebb78b67-3b71-4715-88d1-d7f829d3a1b8',name:'Algjebër dhe Gjeometri Analitike',semester:1,sort_order:2,branch:'Inxhinieri Elektronike',study_year:1},
  {id:'55c07a78-5c89-4b0f-9cea-a8cca7d9b478',name:'Elemente Informatike',semester:1,sort_order:3,branch:'Inxhinieri Elektronike',study_year:1},
  {id:'9ffc89de-b21c-43fa-93c2-f09a7aba8a12',name:'Analizë Matematike 1',semester:1,sort_order:4,branch:'Inxhinieri Elektronike',study_year:1},
]

function CoverArt({title,type,config}:{title:string;type:string;config?:CoverConfig|null}) { const c=config||{}; const a=c.color1||'#172c50', b=c.color2||'#542d78', accent=c.accent||'#66e6d2', shape=c.shape||'cube', symbol=c.symbol||'∑', pattern=c.pattern||'grid'; return <div className={'lesson-cover cover-'+shape+' pattern-'+pattern} style={{'--cover-a':a,'--cover-b':b,'--cover-accent':accent} as any}><div className="cover-glow"/><div className="cover-geometry"><span/><i/><b/></div><div className="cover-topline">WEB STUDENT FOR ENGINEERING <span>STUDY NOTES / 01</span></div><div className="cover-symbol">{symbol}</div><div className="cover-copy"><small>{type==='lecture'?'LECTURE NOTES':type==='seminar'?'SEMINAR WORK':'EXAM ARCHIVE'}</small><strong>{title}</strong><span>INXHINIERI ELEKTRONIKE</span></div><div className="cover-footer"><span>LEARN · ANALYZE · CREATE</span><b>01 / ∞</b></div></div> }

function StudyLibrary({initialTab='lecture'}:{initialTab?:'lecture'|'seminar'|'exam'}) {
  const [tab,setTab]=useState<'lecture'|'seminar'|'exam'>(initialTab)
  const [subjects,setSubjects]=useState<StudySubject[]>([])
  const [materials,setMaterials]=useState<StudyMaterial[]>([])
  const [selected,setSelected]=useState<string|null>(null)
  const [loading,setLoading]=useState(true)
  const [semester,setSemester]=useState(1)
  const [error,setError]=useState('')
  const [profile,setProfile]=useState<{user_id:string;full_name:string;branch:string;study_year:number}|null>(null)
  const [profileLoading,setProfileLoading]=useState(true)
  useEffect(()=>{
    const client=studentSupabase
    if(!client){setProfileLoading(false);return}
    let live=true
    const sync=async(user:any)=>{
      if(!user){if(live)setProfile(null);return}
      await client.rpc('ensure_student_profile')
      const {data,error}=await client.from('student_profiles').select('user_id,full_name,branch,study_year').eq('user_id',user.id).maybeSingle()
      if(live)setProfile(error||!data?null:data)
    }
    client.auth.getSession().then(({data})=>sync(data.session?.user||null)).finally(()=>{if(live)setProfileLoading(false)})
    const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>{void sync(session?.user||null)})
    return()=>{live=false;subscription.unsubscribe()}
  },[])
  useEffect(()=>{
    if(profileLoading)return
    // Biblioteka dhe shënimet hapen vetëm pasi studenti të jetë regjistruar dhe identifikuar.
    if(!profile){setSubjects([]);setMaterials([]);setSelected(null);setLoading(false);setError('');return}
    if(!studentSupabase){setSubjects([]);setMaterials([]);setLoading(false);setError('Lidhja me bibliotekën nuk është konfiguruar.');return}
    const branch=profile.branch
    const studyYear=profile.study_year
    let live=true;setLoading(true);setSelected(null);setError('')
    Promise.all([
      studentSupabase.from('study_subjects').select('id,name,semester,sort_order,branch,study_year').eq('is_active',true).eq('branch',branch).eq('study_year',studyYear).order('sort_order'),
      studentSupabase.from('study_materials').select('id,subject_id,title,material_type,description,file_url,academic_year,original_file_name,cover_config').eq('is_published',true).order('sort_order')
    ]).then(([s,m])=>{
      if(s.error) throw s.error
      if(m.error) throw m.error
      if(!live)return
      setSubjects((s.data||[]) as StudySubject[])
      setMaterials((m.data||[]) as StudyMaterial[])
    }).catch(e=>{if(live)setError(e.message||'Nuk u ngarkuan materialet.')}).finally(()=>{if(live)setLoading(false)})
    return()=>{live=false}
  },[profileLoading,profile?.branch,profile?.study_year])
  const visibleSubjects=subjects.filter(s=>s.semester===semester)
  const shownMaterials=materials.filter(m=>m.subject_id===selected && m.material_type===tab)
  return <section className="study-library" id="study-library">
    <div className="study-heading"><div><div className="section-kicker">02 — STUDENT RESOURCE CENTER</div><h2>Materialet e <em>studimit.</em></h2><p>{profile?`Materiale për ${profile.branch} · Bachelor · Viti ${profile.study_year}. Zgjidh semestrin dhe llojin e materialit.`:'Regjistrohu për të parë lëndët dhe materialet që i përkasin degës dhe vitit tënd.'}</p></div><div className="study-mark"><BookOpen size={25}/><span>{profile?`YEAR 0${profile.study_year}`:'STUDENT'}<br/>{profile?profile.branch.toUpperCase():'ACCESS'}</span></div></div>
    <div className="study-tabs study-tabs-separated">
      <button className={tab==='lecture'?'active':''} onClick={()=>{setTab('lecture');setSelected(null)}}><BookOpen size={17}/> Leksione</button>
      <button className={tab==='seminar'?'active':''} onClick={()=>{setTab('seminar');setSelected(null)}}><Code2 size={17}/> Seminare</button>
      <button className={tab==='exam'?'active':''} onClick={()=>{setTab('exam');setSelected(null)}}><GraduationCap size={18}/> Teza provimesh</button>
    </div>
    <div className="semester-switch"><span>SEMESTRI</span><button className={semester===1?'active':''} onClick={()=>{setSemester(1);setSelected(null)}}>01</button><button className={semester===2?'active':''} onClick={()=>{setSemester(2);setSelected(null)}}>02</button></div>
    {error&&<p className="notice error">{error}</p>}
    {profileLoading?<div className="study-empty">Po kontrollohet regjistrimi...</div>:!profile?<div className="study-empty"><h3>Regjistrimi kërkohet për të parë materialet</h3><p>Lëndët dhe dokumentet ndahen sipas degës, vitit dhe semestrit. Pas regjistrimit, do të shfaqen vetëm leksionet, seminaret dhe tezat që i përkasin vitit dhe degës tënde. Materialet e viteve të tjera nuk do të shfaqen.</p><p>Regjistrohu ose hyr në llogarinë studentore më poshtë për të vazhduar.</p></div>:loading?<div className="study-empty">Duke ngarkuar materialet...</div>:<div className="study-layout">
      <div className="subject-list"><div className="study-list-label">ZGJIDH LËNDËN <span>{visibleSubjects.length.toString().padStart(2,'0')}</span></div>
        {visibleSubjects.length?visibleSubjects.map((s,i)=><button key={s.id} className={selected===s.id?'selected':''} onClick={()=>{if(selected!==s.id)void trackStudentActivity(studentSupabase,'subject_open',{entityId:s.id,entityTitle:s.name,metadata:{branch:profile?.branch,study_year:profile?.study_year,semester:s.semester,material_category:tab}});setSelected(selected===s.id?null:s.id)}}><span className="subject-number">{String(i+1).padStart(2,'0')}</span><span>{s.name}</span><ArrowUpRight size={16}/></button>):<p className="study-empty small">Lëndët e këtij semestri do të shtohen së shpejti.</p>}
      </div>
      <div className="material-panel">
        {!selected?<div className="material-placeholder"><Layers3 size={30}/><h3>Zgjidh një lëndë</h3><p>Hap lëndën për të parë {tab==='exam'?'teza provimesh':tab==='seminar'?'seminaret':'leksionet'} e disponueshme.</p></div>:
          <><div className="material-panel-head"><div><span className="section-kicker">{tab==='exam'?'EXAM ARCHIVE':tab==='seminar'?'SEMINAR MATERIALS':'LECTURE NOTES'}</span><h3>{subjects.find(s=>s.id===selected)?.name}</h3></div><span className="material-total">{shownMaterials.length.toString().padStart(2,'0')} MATERIALE</span></div>
          {shownMaterials.length?<div className="material-list">{shownMaterials.map(m=><article className="material-item material-item-cover" key={m.id}><CoverArt title={m.title} type={m.material_type} config={m.cover_config}/><span className="material-icon">{m.material_type==='lecture'?<BookOpen size={18}/>:m.material_type==='seminar'?<Code2 size={18}/>:<GraduationCap size={18}/>}</span><div className="material-info"><b>{m.title}</b><span>{m.material_type==='lecture'?'LEKSION':m.material_type==='seminar'?'SEMINAR':'TEZË'}{m.academic_year?' · '+m.academic_year:''}</span>{m.description&&<p>{m.description}</p>}</div>{m.file_url?<div className="material-file-actions"><a className="download-material" href={m.file_url} target="_blank" rel="noreferrer" onClick={()=>void trackStudentActivity(studentSupabase,'material_open',{entityId:m.id,entityTitle:m.title,metadata:{material_type:m.material_type,subject_id:m.subject_id,subject_title:subjects.find(s=>s.id===m.subject_id)?.name||''}})}>Hap <ArrowUpRight size={15}/></a><a className="download-material original-download" href={m.file_url+(m.file_url.includes('?')?'&':'?')+'download='+encodeURIComponent(m.original_file_name||m.title||'material')} download onClick={()=>void trackStudentActivity(studentSupabase,'material_download',{entityId:m.id,entityTitle:m.title,metadata:{material_type:m.material_type,subject_id:m.subject_id,subject_title:subjects.find(s=>s.id===m.subject_id)?.name||''}})}>{'Shkarko dokumentin'} <Download size={15}/></a></div>:<span className="coming-soon">SË SHPEJTI</span>}</article>)}</div>:<div className="study-empty small">Ende nuk ka materiale të publikuara në këtë kategori. Do t'i shtojmë sapo të ngarkohen dokumentet.</div>}
          </>}
      </div>
    </div>}
  </section>
}


function ApprovedStudentContributions(){
 const [rows,setRows]=useState<any[]>([])
 const [loading,setLoading]=useState(true)
 useEffect(()=>{
  let live=true
  const client=studentSupabase
  if(!client){setLoading(false);return}
  client.from('student_contributions')
   .select('id,title,description,contribution_type,subject_name,branch,study_year,file_url,original_file_name,created_at')
   .eq('status','approved').order('created_at',{ascending:false}).limit(24)
   .then(({data,error})=>{if(!live)return;if(!error)setRows(data||[]);setLoading(false)})
  return()=>{live=false}
 },[])
 if(!loading&&!rows.length)return null
 const label=(type:string)=>type==='lecture'?'Leksion':type==='seminar'?'Seminar':type==='project'?'Projekt':'Dokument'
 return <section className="approved-contributions" id="student-contributions">
  <div className="section-intro"><div><div className="section-kicker">STUDENT COMMUNITY / APPROVED WORK</div><h2>Kontributet e <em>studentëve.</em></h2><p>Materiale dhe projekte të kontrolluara e miratuara nga administratori. Publikohen këtu dhe në aplikacionin studentor.</p></div><div className="collection-count"><b>{loading?'—':String(rows.length).padStart(2,'0')}</b><span>KONTRIBUTE<br/>TË MIRATUARA</span></div></div>
  {loading?<p className="empty">Po ngarkohen kontributet…</p>:<div className="approved-contribution-grid">{rows.map(row=><article className="approved-contribution-card" key={row.id}><div className="approved-contribution-icon"><FileText size={20}/></div><div className="approved-contribution-meta"><span>{label(row.contribution_type)}</span><span>{row.branch||'Inxhinieri'} · Viti {row.study_year||'—'}</span></div><h3>{row.title}</h3>{row.description&&<p>{row.description}</p>}<small>{row.subject_name||'Material akademik'} · {row.original_file_name||'Skedar'}</small>{row.file_url&&<a href={row.file_url} target="_blank" rel="noreferrer">Hap materialin <ArrowUpRight size={15}/></a>}</article>)}</div>}
 </section>
}

function Home() {
  const [items,setItems]=useState<Project[]>([]),[loading,setLoading]=useState(true),[query,setQuery]=useState(''),[cat,setCat]=useState('Të gjitha'),[error,setError]=useState('')
  useEffect(()=>{getApprovedProjects().then(setItems).catch(e=>setError(e.message||'Gabim gjatë leximit nga Supabase.')).finally(()=>setLoading(false))},[])
  const filtered=useMemo(()=>items.filter(p=>{const q=query.toLowerCase();const hay=[p.title,p.description,...(p.technologies||[]),...(p.category_names||[])].join(' ').toLowerCase();return hay.includes(q)&&(cat==='Të gjitha'||(p.category_names||[]).some(x=>x.toLowerCase()===cat.toLowerCase()))}),[items,query,cat])
  return <>
    <section className="hero">
      <div className="hero-grid"/>
      <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> PLATFORMË AKADEMIKE INXHINIERIKE <span className="eyebrow-line"/></div>
        <h1>Njohuri që frymëzojnë,<br/><em>ide që transformojnë.</em></h1>
        <p className="hero-description">Një platformë akademike për studentët e inxhinierisë në Shqipëri. Gjej leksione, seminare, ushtrime dhe teza provimesh të organizuara sipas degës, vitit dhe lëndës. Burimi yt i dijes, nga viti i parë deri në përfundimin e studimeve.</p>
        <label className="search"><Search size={19}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Kërko projekte, teknologji, ide..."/><kbd>↵</kbd></label>
        <div className="hero-actions"><a className="primary-action" href="#categories">Eksploro koleksionin <ArrowDownRight size={17}/></a><StudentAppInstallButton/><span><Globe2 size={15}/> Një hapësirë për dije dhe bashkëpunim</span></div>
      </div>
      <div className="hero-art math-art" aria-hidden="true">
        <div className="math-art-heading"><span>ENGINEERING / MATHEMATICS</span><b>∴</b></div>
        <div className="math-art-grid">
          <div className="math-tile math-tile-large"><span>∑</span><small>ANALYSIS</small></div>
          <div className="math-tile"><span>π</span><small>GEOMETRY</small></div>
          <div className="math-tile"><span>∫</span><small>CALCULUS</small></div>
          <div className="math-tile"><span>λ</span><small>ENGINEERING</small></div>
          <div className="math-tile math-tile-wide"><span>f(x) = ax² + bx + c</span><small>THINK · SOLVE · CREATE</small></div>
        </div>
        <div className="math-art-footer"><span>VECTORBASE FOR ENGINEERING</span><span>01 / 04</span></div>
      </div>
      <div className="hero-bottom"><span>01 / DISCOVER</span><span>02 / EXPLORE</span><span>03 / CREATE</span><span className="scroll-cue">SCROLL TO EXPLORE ↓</span></div>
    </section>
    <div className="ticker"><div>LEARN <i>✳</i> EXPLORE <i>✳</i> CREATE <i>✳</i> ENGINEER <i>✳</i> LEARN <i>✳</i> EXPLORE <i>✳</i> CREATE <i>✳</i> ENGINEER <i>✳</i></div></div>
    <section className="branch-overview"><div className="section-kicker">01 — FUSHAT E STUDIMIT</div><div className="branch-overview-head"><h2>Një platformë për <em>katër degë.</em></h2><p>Materiale akademike të organizuara për studentët e të gjitha degëve dhe viteve të studimit.</p></div><div className="branch-overview-grid"><article><Code2/><span>01</span><h3>Inxhinieri Elektronike</h3></article><article><Layers3/><span>02</span><h3>Inxhinieri Informatike</h3></article><article><Globe2/><span>03</span><h3>Inxhinieri Telekomunikacioni</h3></article><article><Orbit/><span>04</span><h3>Inxhinieri Elektrike</h3></article></div><div className="branch-years"><span>ORGANIZUAR SIPAS VITEVE</span><b>VITI I</b><b>VITI II</b><b>VITI III</b><b>VITI IV</b></div></section><StudyLibrary/><GlobalStudyResources/><StudentFeatures/><ApprovedStudentContributions/>
    <main id="categories" className="catalog"><div className="section-intro"><div><div className="section-kicker">01 — THE COLLECTION</div><h2>Ide që marrin <em>formë.</em></h2><p>Eksploro projekte dhe krijime teknologjike nga komuniteti inxhinierik.</p></div><div className="collection-count"><b>{String(items.length).padStart(2,'0')}</b><span>PROJEKTE<br/>NË ARKIV</span></div></div>
      <div className="catalog-toolbar"><div className="filters">{categories.map(c=><button className={cat===c?'active':''} key={c} onClick={()=>setCat(c)}>{c}</button>)}</div><span className="result-count">{filtered.length} REZULTATE <i/></span></div>
      {!isSupabaseConfigured&&<p className="notice">Konfigurimi i Supabase mungon. Shto çelësat në variablat e mjedisit.</p>}{error&&<p className="notice error">{error}</p>}
      {loading?<p className="empty">Duke ngarkuar koleksionin...</p>:filtered.length?<div className="grid">{filtered.map((p,i)=><Card key={p.id} p={p} index={i}/>)}</div>:<div className="empty"><Layers3 size={32}/><h3>Koleksioni po pret projektet e para.</h3><p>Projektet e aprovuara në Supabase do të shfaqen automatikisht këtu.</p></div>}
      <div className="catalog-note"><span>WEB STUDENT FOR ENGINEERING / INDEX</span><span>Një arkiv i hapur për krijuesit e së ardhmes <ArrowUpRight size={14}/></span></div>
    </main><Footer/>
  </>
}
function Detail() {
 const {id}=useParams(),[p,setP]=useState<Project|null>(null),[loading,setLoading]=useState(true)
 useEffect(()=>{let live=true;(async()=>{if(!supabase||!id){setLoading(false);return}const cols='id,title,slug,description,source_url:repository_url,demo_url,docs_url:documentation_url,preview_image_url:thumbnail_url,technologies,license_name,created_at,updated_at';let r=await supabase.from('projects').select(cols).eq('id',id).eq('status','approved').maybeSingle();if(!r.data)r=await supabase.from('projects').select(cols).eq('slug',id).eq('status','approved').maybeSingle();if(live)setP(r.data as Project|null);if(r.data)void trackStudentActivity(studentSupabase,'project_open',{entityId:r.data.id,entityTitle:r.data.title});setLoading(false)})();return()=>{live=false}},[id])
 if(loading)return <main className="empty">Duke ngarkuar...</main>
 if(!p)return <main className="empty"><h2>Projekti nuk u gjet.</h2><Link to="/">Kthehu te katalogu</Link></main>
 return <><main className="detail"><Link to="/" className="back-link">← Kthehu te koleksioni</Link><div className="section-kicker">PROJECT DETAILS / WEB STUDENT FOR ENGINEERING</div><h1>{p.title}</h1><p>{p.description}</p><div className="tags">{(p.technologies||[]).map(t=><span key={t}>{t}</span>)}</div><div className="actions">{p.source_url&&<a href={p.source_url} target="_blank" rel="noreferrer"><Github/> Shiko burimin <ExternalLink/></a>}{p.demo_url&&<a href={p.demo_url} target="_blank" rel="noreferrer" download>Shkarko projektin <Download/></a>}{p.docs_url&&<a href={p.docs_url} target="_blank" rel="noreferrer"><BookOpen/> Dokumentacioni</a>}</div><p className="notice">Licenca: {p.license_name||'E pakonfirmuar'}</p></main><Footer/></>
}
function Admin({standalone=false}:{standalone?:boolean}) {
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[user,setUser]=useState<any>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
 const [adminTab,setAdminTab]=useState<'overview'|'students'|'analytics'|'create'|'projects'|'messages'|'group'|'documents'|'upload'|'contributions'|'global-resources'>('overview')
 const [adminMenuOpen,setAdminMenuOpen]=useState(false)
 const openAdminSection=(section:'students'|'documents'|'projects'|'contributions'|'upload'|'global-resources')=>{setAdminTab(section);setAdminMenuOpen(false);window.location.hash='admin-'+(section==='global-resources'?'global-resources':section)};
 useEffect(()=>{const syncAdminRoute=()=>{const route=window.location.hash.replace(/^#/,'').split('?')[0];const routes:Record<string,typeof adminTab>={'admin-students':'students','admin-documents':'documents','admin-projects':'projects','admin-contributions':'contributions','admin-upload':'upload','admin-global-resources':'global-resources','admin-messages':'messages','admin-analytics':'analytics'};const next=routes[route];if(next)setAdminTab(next)};syncAdminRoute();window.addEventListener('hashchange',syncAdminRoute);return()=>window.removeEventListener('hashchange',syncAdminRoute)},[])
 const [uploadBranch,setUploadBranch]=useState('Inxhinieri Elektronike'),[uploadBranches,setUploadBranches]=useState<string[]>(['Inxhinieri Elektronike']),[uploadYear,setUploadYear]=useState('1'),[uploadSemester,setUploadSemester]=useState('1'),[uploadSubjectSearch,setUploadSubjectSearch]=useState('')
 const [deleteBranch,setDeleteBranch]=useState('Të gjitha degët'),[deleteYear,setDeleteYear]=useState('Të gjitha vitet'),[deleteSemester,setDeleteSemester]=useState('Të gjithë semestrat'),[deleteSubjectSearch,setDeleteSubjectSearch]=useState('')
 const openAdminMessages=(conversationId?:string)=>{window.location.hash='admin-messages'+(conversationId?'?conversation='+encodeURIComponent(conversationId):'');setAdminTab('messages')}
 const [subjects,setSubjects]=useState<StudySubject[]>(defaultAdminSubjects),[subjectId,setSubjectId]=useState(defaultAdminSubjects[0].id),[materialType,setMaterialType]=useState<'lecture'|'seminar'|'exam'>('lecture')
 const [subjectDraftName,setSubjectDraftName]=useState(''),[subjectDraftBranch,setSubjectDraftBranch]=useState('Inxhinieri Elektronike'),[subjectDraftYear,setSubjectDraftYear]=useState('1'),[subjectDraftSemester,setSubjectDraftSemester]=useState('1'),[subjectMessage,setSubjectMessage]=useState(''),[subjectBusy,setSubjectBusy]=useState(false),[deletingSubjectId,setDeletingSubjectId]=useState<string|null>(null)
 const [files,setFiles]=useState<File[]>([]),[description,setDescription]=useState(''),[academicYear,setAcademicYear]=useState('2026–2027'),[uploadMessage,setUploadMessage]=useState(''),[uploaded,setUploaded]=useState(0)
 const [documents,setDocuments]=useState<AdminMaterial[]>([]),[documentsLoading,setDocumentsLoading]=useState(false),[deletingId,setDeletingId]=useState<string|null>(null),[managementMessage,setManagementMessage]=useState(''),[coverDocId,setCoverDocId]=useState<string|null>(null),[coverDraft,setCoverDraft]=useState<CoverConfig>({color1:'#172c50',color2:'#542d78',accent:'#66e6d2',shape:'cube',symbol:'∑',pattern:'grid'}),[coverSaving,setCoverSaving]=useState(false)
 useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>setUser(data.session?.user||null));const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setUser(s?.user||null));return()=>subscription.unsubscribe()},[])
 useEffect(()=>{
  if(!('serviceWorker' in navigator))return
  const chooseTab=(target:string)=>{const map:Record<string,typeof adminTab>={'admin-students':'students','admin-messages':'messages','admin-registrations':'students'};if(map[target])setAdminTab(map[target])}
  const onMessage=(event:MessageEvent)=>{if(event.data?.type==='ADMIN_NOTIFICATION_CLICK'){chooseTab(event.data.target);if(event.data.conversationId)window.location.hash='admin-messages?conversation='+encodeURIComponent(event.data.conversationId)}}
  navigator.serviceWorker.addEventListener('message',onMessage)
  const hash=window.location.hash.replace(/^#/,'');if(hash)chooseTab(hash.split('?')[0])
  return()=>navigator.serviceWorker.removeEventListener('message',onMessage)
 },[])
 useEffect(()=>{if(!supabase)return;let live=true;supabase.from('study_subjects').select('id,name,semester,sort_order,branch,study_year').eq('is_active',true).order('sort_order').then(({data,error})=>{if(!live)return;if(error){setMessage('Nuk u lexuan lëndët nga databaza: '+error.message);return}const rows=(data||[]) as StudySubject[];if(rows.length){setSubjects(rows);setSubjectId(current=>rows.some(row=>row.id===current)?current:rows[0].id)}else setMessage('Nuk u gjet asnjë lëndë aktive në databazë.')});return()=>{live=false}},[])
 async function login(e:FormEvent){e.preventDefault();if(!supabase)return;setBusy(true);setMessage('');const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error)setMessage(error.message);else if(data.user?.app_metadata?.role!=='admin'){await supabase.auth.signOut();setMessage('Kjo llogari nuk ka autorizim administratori.')}else setMessage('Hyrja u krye me sukses.');setBusy(false)}
 async function logout(){await supabase?.auth.signOut();setUser(null);setEmail('');setPassword('');setMessage('')}
 async function createStudySubject(e:FormEvent){e.preventDefault();if(!supabase||!subjectDraftName.trim())return;setSubjectBusy(true);setSubjectMessage('');const sameGroup=subjects.filter(x=>x.branch===subjectDraftBranch&&x.study_year===Number(subjectDraftYear)&&x.semester===Number(subjectDraftSemester));const {data,error}=await supabase.from('study_subjects').insert({name:subjectDraftName.trim(),branch:subjectDraftBranch,study_year:Number(subjectDraftYear),semester:Number(subjectDraftSemester),sort_order:sameGroup.length+1,is_active:true}).select('id,name,semester,sort_order,branch,study_year').single();if(error)setSubjectMessage('Lënda nuk u krijua: '+error.message);else{setSubjects(rows=>[...rows,data as StudySubject]);setSubjectId(data.id);setSubjectDraftName('');setSubjectMessage('Lënda u shtua. Tani mund të ngarkosh leksione, seminare dhe teza për të.')}setSubjectBusy(false)}
 async function deleteStudySubject(subject:StudySubject){
  if(!supabase||deletingSubjectId)return
  const {data:linkedRows,error:linkedError}=await supabase.from('study_materials').select('id,storage_path').eq('subject_id',subject.id)
  if(linkedError){setSubjectMessage('Nuk u kontrolluan materialet e lëndës: '+linkedError.message);return}
  const linked=linkedRows||[]
  const confirmed=window.confirm('A dëshiron të fshish lëndën “'+subject.name+'” për '+subject.branch+', vitin '+subject.study_year+', semestrin '+subject.semester+'?\n\nDo të fshihen përgjithmonë edhe '+linked.length+' materiale të lidhura (leksione, seminare dhe teza). Ky veprim nuk mund të zhbëhet.')
  if(!confirmed)return
  setDeletingSubjectId(subject.id);setSubjectMessage('')
  const {error}=await supabase.from('study_subjects').delete().eq('id',subject.id)
  if(error){setSubjectMessage('Lënda nuk u fshi: '+error.message);setDeletingSubjectId(null);return}
  const paths=linked.map((doc:any)=>doc.storage_path).filter((path:any):path is string=>!!path)
  let storageWarning=''
  for(let i=0;i<paths.length;i+=1000){
   const {error:storageError}=await supabase.storage.from('study-materials').remove(paths.slice(i,i+1000))
   if(storageError)storageWarning=' Lënda dhe materialet u hoqën nga databaza, por disa skedarë mund të kenë mbetur në Storage: '+storageError.message
  }
  setSubjects(rows=>rows.filter(row=>row.id!==subject.id))
  setDocuments(rows=>rows.filter(row=>row.subject_id!==subject.id))
  setSubjectId(current=>current===subject.id?(subjects.find(row=>row.id!==subject.id)?.id||''):current)
  setSubjectMessage('Lënda “'+subject.name+'” u fshi me sukses.'+storageWarning)
  setDeletingSubjectId(null)
 }
 async function uploadFiles(e:FormEvent){
  e.preventDefault()
  if(!supabase||!subjectId||!files.length||!uploadBranches.length)return
  const selectedSubject=subjects.find(s=>s.id===subjectId)
  if(!selectedSubject)return
  const targets=uploadSubjects.filter(s=>s.name.trim().toLocaleLowerCase('sq')===selectedSubject.name.trim().toLocaleLowerCase('sq'))
  if(!targets.length){setUploadMessage('Nuk u gjet asnjë lëndë për degët e zgjedhura.');return}
  setBusy(true);setUploaded(0);setUploadMessage('Po ngarkohen dokumentet në '+targets.length+' degë...')
  let ok=0
  const errors:string[]=[]
  for(const file of files){
   if(file.size>50*1024*1024){errors.push(file.name+': kalon kufirin 50 MB.');setUploaded(v=>v+1);continue}
   const safeName=file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/-+/g,'-')
   const ext=(file.name.split('.').pop()||'').toLowerCase()
   const mime:Record<string,string>={pdf:'application/pdf',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',ppt:'application/vnd.ms-powerpoint',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',xls:'application/vnd.ms-excel',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',zip:'application/zip',txt:'text/plain'}
   const contentType=file.type||mime[ext]||'application/octet-stream'
   const uploadFile=file.type?file:new File([file],file.name,{type:contentType})
   for(const target of targets){
    const path=target.id+'/'+materialType+'/'+crypto.randomUUID()+'-'+safeName
    try{
     await uploadStorageFile(supabase,'study-materials',path,uploadFile)
     const url=supabase.storage.from('study-materials').getPublicUrl(path).data.publicUrl
     const title=file.name.replace(/\\.[^.]+$/,'').replace(/[_-]+/g,' ')
     const {error:dbError}=await supabase.from('study_materials').insert({subject_id:target.id,title,material_type:materialType,description:description||null,file_url:url,storage_path:path,original_file_name:file.name,academic_year:academicYear||null,cover_config:{color1:'#172c50',color2:'#542d78',accent:'#66e6d2',shape:'cube',symbol:'∑',pattern:'grid'},is_published:true})
     if(dbError){await supabase.storage.from('study-materials').remove([path]);throw dbError}
     ok++
    }catch(error:any){
     const reason=error?.message||error?.error||'Gabim i panjohur gjatë ngarkimit.'
     errors.push(file.name+' ('+target.branch+'): '+reason)
    }
   }
   setUploaded(v=>v+1)
  }
  setUploadMessage(ok+' publikime u krijuan në '+targets.length+' degët.'+(errors.length?' Probleme: '+errors.join(' | '):''))
  if(ok){setFiles([]);setDescription('');const input=document.getElementById('study-pdf-files') as HTMLInputElement|null;if(input)input.value=''}
  setBusy(false)
 }

 const [driveFolderUrl,setDriveFolderUrl]=useState('https://drive.google.com/drive/folders/1_n-S7s0e1uJdtamz4tbdoBAyEzTW8Cjh')
 const [driveBusy,setDriveBusy]=useState(false),[driveMessage,setDriveMessage]=useState(''),[driveProgress,setDriveProgress]=useState({done:0,total:0})
 async function importDriveFolder(){
  if(!supabase||!subjectId)return
  const clientId=(import.meta as any).env.VITE_GOOGLE_CLIENT_ID as string|undefined
  if(!clientId){setDriveMessage('Mungon VITE_GOOGLE_CLIENT_ID. Duhet të konfigurohet OAuth Client ID në Google Cloud dhe në Netlify.');return}
  let folderId=''
  try{const parsed=new URL(driveFolderUrl);folderId=parsed.pathname.split('/folders/')[1]?.split('/')[0]||parsed.searchParams.get('id')||''}catch{}
  if(!folderId){setDriveMessage('Linku i folderit nuk duket i saktë.');return}
  setDriveBusy(true);setDriveMessage('Po lidhemi me Google Drive...');setDriveProgress({done:0,total:0})
  try{
   await new Promise<void>((resolve,reject)=>{
    const w=window as any
    if(w.google?.accounts?.oauth2){resolve();return}
    const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.defer=true
    script.onload=()=>resolve();script.onerror=()=>reject(new Error('Nuk u ngarkua shërbimi i identifikimit Google.'));document.head.appendChild(script)
   })
   const token=await new Promise<string>((resolve,reject)=>{
    const w=window as any
    const client=w.google.accounts.oauth2.initTokenClient({client_id:clientId,scope:'https://www.googleapis.com/auth/drive.readonly',callback:(response:any)=>response?.access_token?resolve(response.access_token):reject(new Error(response?.error_description||response?.error||'Google nuk dha autorizim.'))})
    client.requestAccessToken({prompt:'consent'})
   })
   const headers={Authorization:'Bearer '+token}
   const all:any[]=[];const folders=[folderId];const visited=new Set<string>()
   while(folders.length){
    const folderId=folders.shift()!;if(visited.has(folderId))continue;visited.add(folderId)
    let pageToken=''
    do{
     const params=new URLSearchParams({q:"'"+folderId+"' in parents and trashed=false",pageSize:'1000',fields:'nextPageToken,files(id,name,mimeType,size)',supportsAllDrives:'true',includeItemsFromAllDrives:'true'})
     if(pageToken)params.set('pageToken',pageToken)
     const response=await fetch('https://www.googleapis.com/drive/v3/files?'+params.toString(),{headers})
     if(!response.ok)throw new Error('Google Drive nuk lejoi leximin e folderit ('+response.status+'). Kontrollo lejet e linkut dhe autorizimin e Google.')
     const data=await response.json()
     for(const item of data.files||[]){if(item.mimeType==='application/vnd.google-apps.folder')folders.push(item.id);else if(item.mimeType==='application/pdf'||['image/jpeg','image/png','image/webp'].includes(item.mimeType))all.push(item)}
     pageToken=data.nextPageToken||''
    }while(pageToken)
    if(all.length>1000)throw new Error('Folderi ka më shumë se 1000 materiale. Ndaje në foldera më të vegjël dhe importoji veçmas.')
   }
   if(!all.length)throw new Error('Nuk u gjetën PDF ose fotografi në folder. Kontrollo nëse llogaria Google ka leje për t’i parë.')
   setDriveProgress({done:0,total:all.length});setDriveMessage('U gjetën '+all.length+' skedarë. Po i ruajmë në WEB STUDENT FOR ENGINEERING...')
   let ok=0;const errors:string[]=[]
   for(const item of all){
    try{
     const response=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(item.id)+'?alt=media&supportsAllDrives=true',{headers})
     if(!response.ok)throw new Error('Nuk u shkarkua nga Drive ('+response.status+').')
     const blob=await response.blob()
     if(blob.size>50*1024*1024)throw new Error('Skedari kalon kufirin 50 MB.')
     const mime=item.mimeType||blob.type||'application/octet-stream'
     const file=new File([blob],item.name,{type:mime})
     const safeName=item.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/-+/g,'-')
     const path=subjectId+'/'+materialType+'/'+crypto.randomUUID()+'-'+safeName
     await uploadStorageFile(supabase,'study-materials',path,file)
     const {data:{publicUrl}}=supabase.storage.from('study-materials').getPublicUrl(path)
     const title=item.name.includes('.')?item.name.slice(0,item.name.lastIndexOf('.')).replace(/[_-]+/g,' '):item.name.replace(/[_-]+/g,' ')
     const {error:dbError}=await supabase.from('study_materials').insert({subject_id:subjectId,title,material_type:materialType,description:description||null,file_url:publicUrl,storage_path:path,original_file_name:item.name,academic_year:academicYear||null,cover_config:{color1:'#172c50',color2:'#542d78',accent:'#66e6d2',shape:'cube',symbol:'∑',pattern:'grid'},is_published:true})
     if(dbError){await supabase.storage.from('study-materials').remove([path]);throw dbError}
     ok++
    }catch(error:any){errors.push(item.name+': '+(error?.message||'gabim i panjohur'))}
    setDriveProgress(v=>({...v,done:v.done+1}))
   }
   setDriveMessage(ok+' nga '+all.length+' materiale u importuan me sukses.'+(errors.length?' Probleme: '+errors.slice(0,8).join(' | '):''))
   if(ok){setDocumentsLoading(true);const {data}=await supabase.from('study_materials').select('id,subject_id,title,material_type,description,file_url,academic_year,storage_path,original_file_name,created_at,cover_config').order('created_at',{ascending:false});setDocuments((data||[]) as AdminMaterial[]);setDocumentsLoading(false)}
  }catch(error:any){setDriveMessage(error?.message||'Importimi nga Google Drive dështoi.')}
  setDriveBusy(false)
 }

 const admin=user?.app_metadata?.role==='admin'
 const uploadSubjects=subjects.filter(s=>uploadBranches.includes(s.branch)&&String(s.study_year)===uploadYear&&String(s.semester)===uploadSemester&&s.name.toLocaleLowerCase('sq').includes(uploadSubjectSearch.trim().toLocaleLowerCase('sq'))).sort((a,b)=>a.sort_order-b.sort_order||a.name.localeCompare(b.name,'sq'))
 const deletableSubjects=subjects.filter(s=>(deleteBranch==='Të gjitha degët'||s.branch===deleteBranch)&&(deleteYear==='Të gjitha vitet'||String(s.study_year)===deleteYear)&&(deleteSemester==='Të gjithë semestrat'||String(s.semester)===deleteSemester)&&s.name.toLocaleLowerCase('sq').includes(deleteSubjectSearch.trim().toLocaleLowerCase('sq'))).sort((a,b)=>a.branch.localeCompare(b.branch,'sq')||a.study_year-b.study_year||a.semester-b.semester||a.name.localeCompare(b.name,'sq'))
 const sortedDocuments=documents.slice().sort((a,b)=>{const sa=subjects.find(x=>x.id===a.subject_id),sb=subjects.find(x=>x.id===b.subject_id);return (sa?.branch||'').localeCompare(sb?.branch||'','sq')||(sa?.study_year||0)-(sb?.study_year||0)||(sa?.semester||0)-(sb?.semester||0)||(sa?.name||'').localeCompare(sb?.name||'','sq')||a.material_type.localeCompare(b.material_type)})
 useEffect(()=>{if(uploadSubjects.length){if(!uploadSubjects.some(s=>s.id===subjectId))setSubjectId(uploadSubjects[0].id)}else if(subjectId)setSubjectId('')},[uploadBranches.join('|'),uploadYear,uploadSemester,uploadSubjectSearch,subjects,subjectId])
 useEffect(()=>{if(!admin||!supabase)return;let live=true;setDocumentsLoading(true);supabase.from('study_materials').select('id,subject_id,title,material_type,description,file_url,academic_year,storage_path,original_file_name,created_at,cover_config').order('created_at',{ascending:false}).then(({data,error})=>{if(!live)return;if(error)setManagementMessage('Dokumentet nuk u lexuan: '+error.message);else setDocuments((data||[]) as AdminMaterial[]);setDocumentsLoading(false)});return()=>{live=false}},[admin])
 async function saveCover(){if(!supabase||!coverDocId)return;setCoverSaving(true);setManagementMessage('');const {error}=await supabase.from('study_materials').update({cover_config:coverDraft}).eq('id',coverDocId);if(error)setManagementMessage('Kopertina nuk u ruajt: '+error.message);else{setDocuments(rows=>rows.map(row=>row.id===coverDocId?{...row,cover_config:coverDraft}:row));setManagementMessage('Kopertina u ruajt me sukses.')}setCoverSaving(false)}
 async function deleteDocument(doc:AdminMaterial){if(!supabase||deletingId)return;const label=doc.original_file_name||doc.title;if(!window.confirm('A je i sigurt që dëshiron të fshish “'+label+'”? Ky veprim nuk mund të zhbëhet.'))return;setDeletingId(doc.id);setManagementMessage('');let path=doc.storage_path;if(!path&&doc.file_url){const marker='/study-materials/';const index=doc.file_url.indexOf(marker);if(index>=0)path=decodeURIComponent(doc.file_url.slice(index+marker.length).split('?')[0])}if(path){const {error:storageError}=await supabase.storage.from('study-materials').remove([path]);if(storageError){setManagementMessage('Dokumenti nuk u fshi nga Storage: '+storageError.message);setDeletingId(null);return}}const {error:dbError}=await supabase.from('study_materials').delete().eq('id',doc.id);if(dbError){setManagementMessage('Skedari u hoq nga Storage, por rekordi nuk u fshi nga databaza: '+dbError.message);setDeletingId(null);return}setDocuments(current=>current.filter(item=>item.id!==doc.id));setManagementMessage('Dokumenti “'+label+'” u fshi me sukses.');setDeletingId(null)}
 return <><main className={"detail admin-page "+(standalone?"admin-app-page":"")}>{standalone&&<div className="admin-app-topbar"><Link to="/" className="brand"><span className="brand-mark"><Layers3 size={19}/></span><span>WEB STUDENT <span className="brand-light">FOR ENGINEERING</span></span></Link><span>ADMIN CONSOLE · PRIVATE</span></div>}<div className="section-kicker">WEB STUDENT FOR ENGINEERING / CONTROL CENTER</div><h1>{standalone?"Admin Console":"Administrimi"}</h1>
 {!isSupabaseConfigured&&<p className="notice error">Supabase nuk është konfiguruar në këtë publikim. Kontrollo variablat VITE_SUPABASE_URL dhe VITE_SUPABASE_PUBLISHABLE_KEY në Netlify.</p>}
 {admin?<><section className="admin-box admin-welcome"><div><p>Mirë se erdhe, <strong>Ledjan Bitri - Admin</strong>.</p><span className="admin-session-label">ADMINISTRATOR · SESION AKTIV</span></div><button type="button" onClick={logout}><LogOut size={16}/> Dil</button></section>
 <div className="admin-menu-bar"><button type="button" className="admin-menu-toggle" aria-expanded={adminMenuOpen} aria-label={adminMenuOpen?'Mbyll menunë':'Hap menunë'} onClick={()=>setAdminMenuOpen(v=>!v)}>{adminMenuOpen?<X size={20}/>:<Menu size={20}/>}<span>{adminMenuOpen?'Mbyll menunë':'Menuja e administratorit'}</span></button><span className="admin-current-section">{({overview:'Përmbledhje',students:'Studentët',analytics:'Statistikat',projects:'Projektet',messages:'Mesazhet',group:'Grupi',documents:'Dokumentet',contributions:'Kontributet',upload:'Publikimi & lëndët','global-resources':'Detyra, kurse & laboratorë'} as Record<string,string>)[adminTab]||'Administrimi'}</span></div>
 <nav className={'admin-section-nav admin-navigation-drawer '+(adminMenuOpen?'open':'')} aria-label="Seksionet e administratorit">
  <div className="admin-drawer-identity"><span className="admin-drawer-avatar">LB</span><div><b>Ledjan Bitri - Admin</b><small>Vectorbase for Engineering</small></div><button type="button" aria-label="Mbyll menunë" onClick={()=>setAdminMenuOpen(false)}><X size={18}/></button></div>
  <details className="admin-nav-group" open><summary>Kontrolli</summary><button type="button" className={adminTab==='overview'?'active':''} onClick={()=>{setAdminTab('overview');setAdminMenuOpen(false)}}>Përmbledhje<ChevronRight size={15}/></button><button type="button" className={adminTab==='analytics'?'active':''} onClick={()=>{setAdminTab('analytics');setAdminMenuOpen(false)}}>Statistikat<ChevronRight size={15}/></button></details>
  <details className="admin-nav-group"><summary>Komuniteti</summary><button type="button" className={adminTab==='students'?'active':''} onClick={()=>{setAdminTab('students');setAdminMenuOpen(false)}}>Studentët<ChevronRight size={15}/></button><button type="button" className={adminTab==='messages'?'active':''} onClick={()=>{setAdminTab('messages');setAdminMenuOpen(false)}}>Mesazhet<ChevronRight size={15}/></button><button type="button" className={adminTab==='group'?'active':''} onClick={()=>{setAdminTab('group');setAdminMenuOpen(false)}}>Grupi<ChevronRight size={15}/></button></details>
  <details className="admin-nav-group"><summary>Materialet</summary><button type="button" className={adminTab==='projects'?'active':''} onClick={()=>{setAdminTab('projects');setAdminMenuOpen(false)}}>Projektet<ChevronRight size={15}/></button><button type="button" className={adminTab==='documents'?'active':''} onClick={()=>{setAdminTab('documents');setAdminMenuOpen(false)}}>Dokumentet<ChevronRight size={15}/></button><button type="button" className={adminTab==='contributions'?'active':''} onClick={()=>{setAdminTab('contributions');setAdminMenuOpen(false)}}>Kontributet<ChevronRight size={15}/></button></details>
  <details className="admin-nav-group"><summary>Publikimi akademik</summary><button type="button" className={adminTab==='upload'?'active':''} onClick={()=>{setAdminTab('upload');setAdminMenuOpen(false)}}>Publikimi & lëndët<ChevronRight size={15}/></button><button type="button" className={adminTab==='global-resources'?'active':''} onClick={()=>{setAdminTab('global-resources');setAdminMenuOpen(false)}}>Detyra, kurse & laboratorë<ChevronRight size={15}/></button></details>
 </nav>
 {adminTab==='overview'&&<AdminDashboard onOpenMessages={openAdminMessages} onNavigate={openAdminSection} />}
 {adminTab==='students'&&<StudentDirectory/>}
 {adminTab==='analytics'&&<StudentAnalytics/>}
 
 {adminTab==='projects'&&<ProjectManagement/>}
 {adminTab==='contributions'&&<StudentContributionReview/>}
 {adminTab==='messages'&&<AdminInbox/>}
 {adminTab==='group'&&<AdminGroup/>}
 {adminTab==='global-resources'&&<><div className="admin-publishing-tabs" role="tablist" aria-label="Lloji i publikimit"><button type="button" role="tab" aria-selected="false" onClick={()=>{setAdminTab('upload');window.location.hash='admin-upload'}}>Publiko materiale akademike</button><button type="button" role="tab" aria-selected="true" className="active">Detyra, kurse, laboratorë &amp; teza ndër vite</button></div><AdminGlobalResources/></>}
 {adminTab==='documents'&&<section id="admin-documents" className="admin-documents"><div className="admin-documents-head"><div><div className="section-kicker">LIBRARY / DOCUMENT MANAGEMENT</div><h2>Dokumentet e publikuara</h2><p>Menaxho PDF-të që shfaqen te materialet e studimit.</p></div><span className="admin-doc-count">{documents.length.toString().padStart(2,'0')} FILE</span></div>
 {documentsLoading?<p className="study-empty small">Duke ngarkuar dokumentet...</p>:documents.length?<div className="admin-document-list">{sortedDocuments.map(doc=><article className="admin-document-row" key={doc.id}><span className="material-icon"><BookOpen size={17}/></span><div className="admin-document-info"><b>{doc.title}</b><span>{subjects.find(s=>s.id===doc.subject_id)?.branch||'Degë'} · Bachelor · Viti {subjects.find(s=>s.id===doc.subject_id)?.study_year||'—'} · {subjects.find(s=>s.id===doc.subject_id)?.name||'Lëndë'} · {doc.material_type==='lecture'?'LEKSION':doc.material_type==='seminar'?'SEMINAR':'TEZË'}{doc.academic_year?' · '+doc.academic_year:''}</span><small>{doc.original_file_name||'Dokument'}</small></div><div className="admin-document-actions">{doc.file_url&&<><a href={doc.file_url} target="_blank" rel="noreferrer">Hap skedarin</a><a href={doc.file_url+(doc.file_url.includes('?')?'&':'?')+'download='+encodeURIComponent(doc.original_file_name||doc.title)} download>Shkarko dokumentin</a></>}<button type="button" className="cover-edit-button" onClick={()=>{setCoverDocId(coverDocId===doc.id?null:doc.id);setCoverDraft({color1:doc.cover_config?.color1||'#172c50',color2:doc.cover_config?.color2||'#542d78',accent:doc.cover_config?.accent||'#66e6d2',shape:doc.cover_config?.shape||'cube',symbol:doc.cover_config?.symbol||'∑',pattern:doc.cover_config?.pattern||'grid'})}}>Kopertina</button><button type="button" className="delete-document" disabled={!!deletingId} onClick={()=>deleteDocument(doc)}>{deletingId===doc.id?'Duke fshirë…':'Fshi'}</button></div></article>)}</div>:<div className="study-empty small">Nuk ka dokumente të publikuara ende.</div>}
 {coverDocId&&<div className="cover-editor"><div><div className="section-kicker">COVER DESIGNER</div><h3>Personalizo kopertinën</h3></div><CoverArt title={documents.find(d=>d.id===coverDocId)?.title||'Leksioni'} type={documents.find(d=>d.id===coverDocId)?.material_type||'lecture'} config={coverDraft}/><div className="cover-controls"><label>Ngjyra 1<input type="color" value={coverDraft.color1||'#172c50'} onChange={e=>setCoverDraft(v=>({...v,color1:e.target.value}))}/></label><label>Ngjyra 2<input type="color" value={coverDraft.color2||'#542d78'} onChange={e=>setCoverDraft(v=>({...v,color2:e.target.value}))}/></label><label>Theksimi<input type="color" value={coverDraft.accent||'#66e6d2'} onChange={e=>setCoverDraft(v=>({...v,accent:e.target.value}))}/></label><label>Forma<select value={coverDraft.shape||'cube'} onChange={e=>setCoverDraft(v=>({...v,shape:e.target.value as CoverConfig['shape']}))}><option value="cube">Kuboid 3D</option><option value="sphere">Sferë</option><option value="triangle">Trekëndësha</option><option value="orbit">Orbitë</option></select></label><label>Simboli matematikor<select value={coverDraft.symbol||'∑'} onChange={e=>setCoverDraft(v=>({...v,symbol:e.target.value}))}>{['∑','π','∞','√','Δ','∫','∂','λ','θ','Ω','ƒ(x)','E=mc²'].map(x=><option key={x}>{x}</option>)}</select></label><label>Modeli i sfondit<select value={coverDraft.pattern||'grid'} onChange={e=>setCoverDraft(v=>({...v,pattern:e.target.value as CoverConfig['pattern']}))}><option value="grid">Rrjetë</option><option value="dots">Pika</option><option value="lines">Vija</option><option value="none">Pa model</option></select></label></div><div className="cover-editor-actions"><button type="button" onClick={()=>setCoverDraft({color1:'#172c50',color2:'#542d78',accent:'#66e6d2',shape:'cube',symbol:'∑',pattern:'grid'})}>Rikthe dizajnin fillestar</button><button type="button" disabled={coverSaving} onClick={saveCover}>{coverSaving?'Duke ruajtur…':'Ruaj kopertinën'}</button></div></div>}{managementMessage&&<p className={managementMessage.includes('nuk')||managementMessage.includes('por')?'notice error':'notice'}>{managementMessage}</p>}</section>}
 {adminTab==='upload'&&<><div className="admin-publishing-tabs" role="tablist" aria-label="Lloji i publikimit"><button type="button" role="tab" aria-selected="true" className="active">Publiko materiale akademike</button><button type="button" role="tab" aria-selected="false" onClick={()=>{setAdminTab('global-resources');window.location.hash='admin-global-resources'}}>Detyra, kurse, laboratorë &amp; teza ndër vite</button></div><section className="admin-subject-manager"><div className="admin-subject-manager-head"><div><span className="section-kicker">CURRICULUM / SUBJECT MANAGEMENT</span><h2>Menaxho dhe fshi lëndët</h2><p>Filtro sipas degës, vitit dhe semestrit ose kërko drejtpërdrejt emrin e lëndës. Fshirja heq edhe materialet e lidhura.</p></div><span className="admin-doc-count">{subjects.length.toString().padStart(2,'0')} LËNDË</span></div><div className="admin-subject-filters"><label>Dega<select value={deleteBranch} onChange={e=>setDeleteBranch(e.target.value)}><option>Të gjitha degët</option>{['Inxhinieri Elektronike','Inxhinieri Informatike','Inxhinieri Telekomunikacioni','Inxhinieri Elektrike'].map(x=><option key={x}>{x}</option>)}</select></label><label>Viti<select value={deleteYear} onChange={e=>setDeleteYear(e.target.value)}><option value="Të gjitha vitet">Të gjitha vitet</option><option value="1">Viti i parë</option><option value="2">Viti i dytë</option><option value="3">Viti i tretë</option></select></label><label>Semestri<select value={deleteSemester} onChange={e=>setDeleteSemester(e.target.value)}><option value="Të gjithë semestrat">Të gjithë semestrat</option><option value="1">Semestri i parë</option><option value="2">Semestri i dytë</option></select></label><label className="admin-subject-search">Kërko lëndën<input value={deleteSubjectSearch} onChange={e=>setDeleteSubjectSearch(e.target.value)} placeholder="P.sh. Analizë numerike"/></label></div>{deletableSubjects.length?<div className="admin-subject-list">{deletableSubjects.map(subject=><article className="admin-subject-row" key={subject.id}><div className="admin-subject-info"><b>{subject.name}</b><span>{subject.branch} · Viti {subject.study_year} · Semestri {subject.semester}</span><small>{documents.filter(doc=>doc.subject_id===subject.id).length} materiale të lidhura</small></div><button type="button" className="delete-document" disabled={!!deletingSubjectId} onClick={()=>void deleteStudySubject(subject)}>{deletingSubjectId===subject.id?'Duke fshirë…':'Fshi lëndën'}</button></article>)}</div>:<p className="study-empty small">Nuk u gjet asnjë lëndë me këta filtra. Ndrysho degën, vitin, semestrin ose kërkimin.</p>}{subjectMessage&&<p className={subjectMessage.includes('nuk u fshi')||subjectMessage.includes('por disa')?'notice error':'notice'}>{subjectMessage}</p>}</section><form className="admin-add-subject" onSubmit={createStudySubject}><div><span className="section-kicker">SUBJECT SETUP / CURRICULUM</span><h2>Shto lëndë të re</h2><p>Krijo lëndë për një degë, vit dhe semestër. Pastaj ngarko materialet e saj.</p></div><div className="admin-fields"><label>Emri i lëndës<input required value={subjectDraftName} onChange={e=>setSubjectDraftName(e.target.value)} placeholder="P.sh. Fizikë 2"/></label><label>Dega<select value={subjectDraftBranch} onChange={e=>setSubjectDraftBranch(e.target.value)}><option>Inxhinieri Informatike</option><option>Inxhinieri Elektronike</option><option>Inxhinieri Telekomunikacioni</option><option>Inxhinieri Elektrike</option></select></label><label>Viti<select value={subjectDraftYear} onChange={e=>setSubjectDraftYear(e.target.value)}><option value="1">Viti i parë</option><option value="2">Viti i dytë</option><option value="3">Viti i tretë</option></select></label><label>Semestri<select value={subjectDraftSemester} onChange={e=>setSubjectDraftSemester(e.target.value)}><option value="1">Semestri i parë</option><option value="2">Semestri i dytë</option></select></label></div><button type="submit" disabled={subjectBusy||!subjectDraftName.trim()}>{subjectBusy?'Duke ruajtur…':'Shto lëndën'}</button>{subjectMessage&&<p className={subjectMessage.startsWith('Lënda nuk')?'notice error':'notice'}>{subjectMessage}</p>}</form><form id="admin-upload" className="admin-upload" onSubmit={uploadFiles}><div className="admin-upload-head"><div><div className="section-kicker">STUDY MATERIALS / UPLOAD</div><h2>Publiko materiale akademike</h2><p>Zgjidh disa degë njëherësh. I njëjti skedar publikohet te lënda me të njëjtin emër në çdo degë të zgjedhur.</p></div><BookOpen size={28}/></div>
 <div className="admin-fields"><div className="admin-wide"><b>Degët ku do të publikohet</b><div className="admin-branch-checkboxes">{['Inxhinieri Elektronike','Inxhinieri Informatike','Inxhinieri Telekomunikacioni','Inxhinieri Elektrike'].map(x=><label key={x}><input type="checkbox" checked={uploadBranches.includes(x)} onChange={e=>setUploadBranches(v=>e.target.checked?[...v,x]:v.filter(y=>y!==x))}/>{x}</label>)}</div></div><label>Viti<select value={uploadYear} onChange={e=>setUploadYear(e.target.value)}><option value="1">Viti i parë</option><option value="2">Viti i dytë</option><option value="3">Viti i tretë</option></select></label><label>Semestri<select value={uploadSemester} onChange={e=>setUploadSemester(e.target.value)}><option value="1">Semestri i parë</option><option value="2">Semestri i dytë</option></select></label><label>Kërko lëndën<input value={uploadSubjectSearch} onChange={e=>setUploadSubjectSearch(e.target.value)} placeholder="Shkruaj emrin e lëndës…"/></label><label className="admin-wide">Lënda<select value={subjectId} onChange={e=>setSubjectId(e.target.value)} required>{uploadSubjects.map(s=><option key={s.id} value={s.id}>{s.name} · {s.branch}</option>)}</select><small>{uploadSubjects.length?uploadSubjects.length+' lëndë të gjetura. Publikimi bëhet në degët ku ekziston e njëjta lëndë.':'Nuk ka lëndë për degët, vitin dhe semestrin e zgjedhur.'}</small></label><label>Lloji i materialit<select value={materialType} onChange={e=>setMaterialType(e.target.value as 'lecture'|'seminar'|'exam')}><option value="lecture">Leksion</option><option value="seminar">Seminar</option><option value="exam">Tezë provimi</option></select></label><label>Viti akademik<input value={academicYear} onChange={e=>setAcademicYear(e.target.value)} placeholder="2026–2027"/></label><label className="admin-wide">Përshkrim (opsional)<textarea value={description} onChange={e=>setDescription(e.target.value)} rows={2} placeholder="P.sh. Kapitulli 1–3, ushtrime të zgjidhura..."/></label><label className="admin-wide file-picker">Zgjidh skedarët — çdo format i zakonshëm<input id="study-pdf-files" type="file" multiple onChange={e=>setFiles(Array.from(e.target.files||[]))}/><small>{files.length?files.length+' skedar(e) të zgjedhur':'PDF · Word DOC/DOCX · PowerPoint PPT/PPTX · Excel XLS/XLSX · PNG · JPG/JPEG · WEBP · ZIP · TXT dhe formate të tjera · maksimumi 50 MB'}</small></label></div>
 {files.length>0&&<ul className="admin-file-list">{files.map((f,i)=><li key={f.name+i}><span>{f.name}</span><small>{(f.size/1024/1024).toFixed(1)} MB</small></li>)}</ul>}<div className="admin-upload-actions"><button type="submit" disabled={busy||!files.length||!subjectId||!uploadBranches.length}>{busy?'Duke ngarkuar…':'Ngarko dhe publiko'} <ArrowUpRight size={16}/></button>{busy&&<span>{uploaded} / {files.length} skedarë përfunduar</span>}</div>{uploadMessage&&<p className={uploadMessage.includes('Probleme:')?'notice error':'notice'}>{uploadMessage}</p>}</form></>}</>:<form className="login" onSubmit={login} autoComplete="off"><h2>Hyr si administrator</h2><label>Email<input type="email" name="admin-login-email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="off"/></label><label>Fjalëkalimi<input type="password" name="admin-login-password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="new-password"/></label><button type="submit" disabled={busy}>{busy?"Duke u lidhur…":"Hyr"} <ArrowUpRight/></button></form>}
 {message&&<p className="notice admin-message">{message}</p>}
 </main>{!standalone&&<Footer/>}</>
}


type NativePage = 'home'|'materials'|'projects'|'tasks'|'tools'|'community'|'profile'|'contributions'|'resources'
const nativeNavigation = [
 {id:'home' as NativePage,label:'Kreu',icon:HomeIcon,group:'KRYESORE'},
 {id:'materials' as NativePage,label:'Materialet studentore',icon:BookOpen,group:'STUDIMI'},
 {id:'contributions' as NativePage,label:'Kontribuo materiale',icon:UploadCloud,group:'STUDIMI'},
 {id:'resources' as NativePage,label:'Detyra, kurse & laboratorë',icon:ClipboardList,group:'STUDIMI'}, 
 {id:'projects' as NativePage,label:'Projektet',icon:FolderOpen,group:'STUDIMI'},
 {id:'tasks' as NativePage,label:'Detyrat për studentët',icon:PlusCircle,group:'KOMUNITETI'},
 {id:'tools' as NativePage,label:'Mjete inxhinierike',icon:Wrench,group:'MJETET'},
 {id:'community' as NativePage,label:'Grupi dhe administratori',icon:Users,group:'KOMUNITETI'},
 {id:'profile' as NativePage,label:'Profili',icon:UserCircle,group:'LLOGARIA'},
]
function StudentContributions({initialKind='document',filterType}:{initialKind?:string;filterType?:string}={}){
 const [student,setStudent]=useState<any>(null),[rows,setRows]=useState<any[]>([])
 const [title,setTitle]=useState(''),[description,setDescription]=useState(''),[kind,setKind]=useState(initialKind),[subject,setSubject]=useState(''),[file,setFile]=useState<File|null>(null)
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[notice,setNotice]=useState('')
 const load=async()=>{
  if(!studentSupabase)return
  setLoading(true)
  try{
   const {data:{user}}=await studentSupabase.auth.getUser()
   if(!user){setStudent(null);setRows([]);setNotice('Hyr në llogarinë studentore për të ndarë materiale.');return}
   const {data:profile}=await studentSupabase.from('student_profiles').select('full_name,branch,study_year,approved').eq('user_id',user.id).maybeSingle()
   setStudent(profile?{...profile,id:user.id}:null)
   if(!profile?.approved){setRows([]);setNotice('Kjo hapësirë është për studentët me llogari aktive.');return}
   const {data,error}=await studentSupabase.from('student_contributions').select('*').or('status.eq.approved,user_id.eq.'+user.id).order('created_at',{ascending:false}).limit(60)
   if(error)throw error
   setRows(data||[]);setNotice('')
  }catch(e:any){setNotice(e?.message||'Nuk u ngarkuan materialet.')}
  finally{setLoading(false)}
 }
 useEffect(()=>{void load();const sub=studentSupabase?.auth.onAuthStateChange(()=>{void load()}).data.subscription;return()=>sub?.unsubscribe()},[])
 const submit=async(e:FormEvent)=>{
  e.preventDefault();if(!studentSupabase||!student?.id||!file||!title.trim())return
  if(file.size>50*1024*1024){setNotice('Skedari nuk mund të jetë mbi 50 MB.');return}
  setBusy(true);setNotice('')
  try{
   const {data:{user}}=await studentSupabase.auth.getUser();if(!user)throw new Error('Sesioni ka përfunduar. Hyr përsëri.')
   const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,'_'),path='student-contributions/'+user.id+'/'+crypto.randomUUID()+'-'+safe
   const {error:uploadError}=await studentSupabase.storage.from('study-materials').upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream'})
   if(uploadError)throw uploadError
   const url=studentSupabase.storage.from('study-materials').getPublicUrl(path).data.publicUrl
   const {error}=await studentSupabase.from('student_contributions').insert({user_id:user.id,title:title.trim(),description:description.trim()||null,contribution_type:kind,subject_name:subject.trim()||null,branch:student.branch||null,study_year:student.study_year||null,file_url:url,storage_path:path,original_file_name:file.name,status:'pending'})
   if(error){await studentSupabase.storage.from('study-materials').remove([path]);throw error}
   setTitle('');setDescription('');setSubject('');setFile(null);setNotice('Materiali u dërgua për shqyrtim. Do të shfaqet për të gjithë pas miratimit.')
   await load()
  }catch(e:any){setNotice(e?.message||'Ngarkimi dështoi.')}
  finally{setBusy(false)}
 }
 return <section className="native-page-section native-contributions">
  <div className="native-section-title"><span className="native-kicker">NDIHMËSO KOMUNITETIN</span><h2>Ndaj njohuritë e tua</h2><p>Ngarko leksione, seminare, dokumente ose projekte që mund t’u vlejnë studentëve të tjerë.</p></div>
  {!student&&<p className="native-task-notice">{notice||'Hyr me llogarinë studentore për të kontribuar.'}</p>}
  {student?.approved&&<form className="native-task-form" onSubmit={submit}>
   <label>Titulli<input required maxLength={180} value={title} onChange={e=>setTitle(e.target.value)} placeholder="p.sh. Leksionet e Fizikës 1"/></label>
   <div className="native-task-form-row"><label>Lloji<select value={kind} onChange={e=>setKind(e.target.value)}><option value="document">Dokument</option><option value="lecture">Leksion</option><option value="seminar">Seminar</option><option value="project">Projekt</option></select></label><label>Lënda<input maxLength={100} value={subject} onChange={e=>setSubject(e.target.value)} placeholder="p.sh. Fizikë 1"/></label></div>
   <label>Përshkrimi<textarea rows={3} maxLength={1000} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Çfarë përmban materiali?"/></label>
   <label>Dokumenti (PDF, Word, PowerPoint, imazh ose ZIP)<input type="file" required accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.webp,.zip" onChange={e=>setFile(e.target.files?.[0]||null)}/></label>
   {file&&<small className="native-file-picked"><FileText size={14}/>{file.name} · {(file.size/1024/1024).toFixed(1)} MB</small>}
   <button className="native-primary-action" type="submit" disabled={busy||!file}>{busy?'Duke ngarkuar…':<><UploadCloud size={17}/> Dërgo për miratim</>}</button>
  </form>}
  {notice&&<p className="native-task-notice">{notice}</p>}
  <div className="native-contribution-list"><h3>{filterType==='project'?'Projektet e studentëve':'Materialet e komunitetit'}</h3>{loading?<p className="native-empty">Po ngarkohen materialet…</p>:(filterType?rows.filter(row=>row.contribution_type===filterType):rows).length?(filterType?rows.filter(row=>row.contribution_type===filterType):rows).map(row=><article className="native-contribution-row" key={row.id}><span className="native-contribution-icon"><FileText/></span><div><b>{row.title}</b><small>{row.subject_name||row.contribution_type} · {row.branch||'Inxhinieri'} · {row.status==='approved'?'I publikuar':row.status==='pending'?'Në pritje':'Nuk u miratua'}</small></div>{row.status==='approved'?<a href={row.file_url} target="_blank" rel="noreferrer" aria-label="Hap materialin"><Download size={18}/></a>:<Clock size={17}/>}</article>):<p className="native-empty">Ende nuk ka materiale të publikuara nga studentët.</p>}</div>
 </section>
}
function StudentContributionReview(){
 const [rows,setRows]=useState<any[]>([])
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState<string|null>(null)
 const [notice,setNotice]=useState('')
 const [editing,setEditing]=useState<string|null>(null)
 const [draft,setDraft]=useState({title:'',description:'',subject_name:'',contribution_type:'document',branch:'Inxhinieri Elektronike',study_year:'1'})
 const [replacement,setReplacement]=useState<File|null>(null)
 const load=async()=>{
  if(!supabase)return
  setLoading(true)
  const {data,error}=await supabase.from('student_contributions').select('*').order('created_at',{ascending:false}).limit(200)
  if(error)setNotice(error.message);else{setRows(data||[]);setNotice('')}
  setLoading(false)
 }
 useEffect(()=>{void load()},[])
 const beginEdit=(row:any)=>{
  setEditing(row.id);setReplacement(null)
  setDraft({title:row.title||'',description:row.description||'',subject_name:row.subject_name||'',contribution_type:row.contribution_type||'document',branch:row.branch||'Inxhinieri Elektronike',study_year:String(row.study_year||1)})
 }
 const saveEdit=async(row:any)=>{
  if(!supabase||!draft.title.trim())return
  setBusy(row.id);setNotice('')
  const patch:any={title:draft.title.trim(),description:draft.description.trim()||null,subject_name:draft.subject_name.trim()||null,contribution_type:draft.contribution_type,branch:draft.branch,study_year:Number(draft.study_year)}
  let newPath:string|null=null
  if(replacement){
   if(replacement.size>50*1024*1024){setNotice('Skedari i ri kalon kufirin 50 MB.');setBusy(null);return}
   const safe=replacement.name.replace(/[^a-zA-Z0-9._-]/g,'_')
   newPath='student-contributions/admin/'+crypto.randomUUID()+'-'+safe
   const {error:uploadError}=await supabase.storage.from('study-materials').upload(newPath,replacement,{upsert:false,contentType:replacement.type||'application/octet-stream'})
   if(uploadError){setNotice('Skedari i ri nuk u ngarkua: '+uploadError.message);setBusy(null);return}
   patch.file_url=supabase.storage.from('study-materials').getPublicUrl(newPath).data.publicUrl
   patch.storage_path=newPath
   patch.original_file_name=replacement.name
  }
  const {error}=await supabase.from('student_contributions').update(patch).eq('id',row.id)
  if(error){if(newPath)await supabase.storage.from('study-materials').remove([newPath]);setNotice('Ndryshimet nuk u ruajtën: '+error.message);setBusy(null);return}
  if(newPath&&row.storage_path)await supabase.storage.from('study-materials').remove([row.storage_path])
  setRows(v=>v.map(x=>x.id===row.id?{...x,...patch}:x))
  setEditing(null);setReplacement(null);setNotice('Kontributi u përditësua. Ndryshimet pasqyrohen te aplikacioni dhe website-i.')
  setBusy(null)
 }
 const review=async(row:any,status:'approved'|'rejected')=>{
  if(!supabase)return
  setBusy(row.id)
  const {error}=await supabase.from('student_contributions').update({status,reviewed_at:new Date().toISOString()}).eq('id',row.id)
  if(error)setNotice(error.message)
  else{setRows(v=>v.map(x=>x.id===row.id?{...x,status}:x));setNotice(status==='approved'?'Materiali u miratua dhe publikohet te arkivi i website-it dhe aplikacioni studentor.':'Materiali u refuzua dhe nuk shfaqet publikisht.')}
  setBusy(null)
 }
 const remove=async(row:any)=>{
  if(!supabase||!window.confirm('Të fshihet përgjithmonë kontributi “'+row.title+'” dhe skedari i tij?'))return
  setBusy(row.id);setNotice('')
  const {error}=await supabase.from('student_contributions').delete().eq('id',row.id)
  if(error){setNotice('Kontributi nuk u fshi: '+error.message);setBusy(null);return}
  if(row.storage_path){const {error:storageError}=await supabase.storage.from('study-materials').remove([row.storage_path]);if(storageError)setNotice('Kontributi u hoq, por skedari mbeti në Storage: '+storageError.message)}
  setRows(v=>v.filter(x=>x.id!==row.id));setEditing(null);setBusy(null)
 }
 const branches=['Inxhinieri Elektronike','Inxhinieri Informatike','Inxhinieri Telekomunikacioni','Inxhinieri Elektrike']
 return <section className="admin-documents admin-contribution-manager">
  <div className="admin-documents-head"><div><span className="section-kicker">STUDENT CONTRIBUTIONS / CONTENT CONTROL</span><h2>Kontributet e studentëve</h2><p>Kontrollo, ndrysho, zëvendëso skedarin, mirato, refuzo ose fshi çdo material të dërguar nga studentët.</p></div><span className="admin-doc-count">{rows.length.toString().padStart(2,'0')} FILE</span></div>
  {notice&&<p className="notice">{notice}</p>}
  {loading?<p className="study-empty small">Po ngarkohen kontributet…</p>:rows.length?<div className="admin-document-list">{rows.map(row=><article className="admin-document-row contribution-admin-row" key={row.id}>
   <span className="material-icon"><FileText size={17}/></span>
   <div className="admin-document-info"><b>{row.title}</b><span>{row.contribution_type} · {row.subject_name||'Pa lëndë'} · {row.branch||'Degë'} · Viti {row.study_year||'—'}</span><small>{row.original_file_name||'Skedar'} · {row.status==='approved'?'I miratuar':row.status==='pending'?'Në pritje':'I refuzuar'}</small>{row.file_url&&<a href={row.file_url} target="_blank" rel="noreferrer">Hap dokumentin</a>}</div>
   <div className="admin-document-actions"><button type="button" onClick={()=>editing===row.id?setEditing(null):beginEdit(row)}>{editing===row.id?'Mbyll':'Ndrysho'}</button>{row.status!=='approved'&&<button type="button" disabled={!!busy} onClick={()=>void review(row,'approved')}>Mirato</button>}{row.status!=='rejected'&&<button type="button" disabled={!!busy} onClick={()=>void review(row,'rejected')}>Refuzo</button>}<button type="button" className="delete-document" disabled={!!busy} onClick={()=>void remove(row)}>Fshi</button></div>
   {editing===row.id&&<div className="contribution-edit-form">
    <label>Titulli<input value={draft.title} onChange={e=>setDraft(v=>({...v,title:e.target.value}))}/></label>
    <label>Përshkrimi<textarea rows={2} value={draft.description} onChange={e=>setDraft(v=>({...v,description:e.target.value}))}/></label>
    <label>Lënda<input value={draft.subject_name} onChange={e=>setDraft(v=>({...v,subject_name:e.target.value}))}/></label>
    <label>Lloji<select value={draft.contribution_type} onChange={e=>setDraft(v=>({...v,contribution_type:e.target.value}))}><option value="document">Dokument</option><option value="lecture">Leksion</option><option value="seminar">Seminar</option><option value="project">Projekt</option></select></label>
    <label>Dega<select value={draft.branch} onChange={e=>setDraft(v=>({...v,branch:e.target.value}))}>{branches.map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Viti<select value={draft.study_year} onChange={e=>setDraft(v=>({...v,study_year:e.target.value}))}><option value="1">Viti 1</option><option value="2">Viti 2</option><option value="3">Viti 3</option><option value="4">Viti 4</option></select></label>
    <label className="replace-contribution-file">Zëvendëso dokumentin<input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.webp,.zip" onChange={e=>setReplacement(e.target.files?.[0]||null)}/><small>{replacement?replacement.name:'Lëre bosh nëse nuk do ta ndryshosh skedarin.'}</small></label>
    <button type="button" disabled={busy===row.id||!draft.title.trim()} onClick={()=>void saveEdit(row)}>{busy===row.id?'Duke ruajtur…':'Ruaj ndryshimet'}</button>
   </div>}
  </article>)}</div>:<p className="study-empty small">Nuk ka kontribute studentore.</p>}
 </section>
}
function EngineeringTools(){
 const [voltage,setVoltage]=useState('12'),[resistance,setResistance]=useState('1000')
 const [frequency,setFrequency]=useState('1000'),[speed,setSpeed]=useState('300000000')
 const [current,setCurrent]=useState('0.5'),[r1,setR1]=useState('100'),[r2,setR2]=useState('220'),[r3,setR3]=useState('330')
 const [capR,setCapR]=useState('1000'),[capC,setCapC]=useState('100')
 const [dbA,setDbA]=useState('2'),[dbB,setDbB]=useState('1'),[binary,setBinary]=useState('1010')
 const [tab,setTab]=useState('electronic')
 const n=(x:string)=>Number(x),fmt=(x:number)=>Number.isFinite(x)?new Intl.NumberFormat('sq-AL',{maximumFractionDigits:6}).format(x):'—'
 const v=n(voltage),r=n(resistance),i=n(current),f=n(frequency),sp=n(speed),a=n(r1),b=n(r2),d=n(r3),cr=n(capR),cc=n(capC)
 const par=(a>0&&b>0&&d>0)?1/(1/a+1/b+1/d):NaN
 const binaryValue=/^[01]+$/.test(binary)?parseInt(binary,2):NaN
 const field=(label:string,value:string,set:(v:string)=>void,unit='')=><label>{label}{unit&&' ('+unit+')'}<input inputMode="decimal" value={value} onChange={e=>set(e.target.value)}/></label>
 return <div className="native-tools">
  <div className="native-section-title"><span className="native-kicker">ENGINEERING TOOLBOX</span><h2>Mjete për çdo degë</h2><p>Llogaritës praktikë për elektronikë, energjetikë, telekomunikacion dhe informatikë.</p></div>
  <div className="native-tool-tabs">{[{id:'electronic',label:'Elektronike'},{id:'electrical',label:'Elektrike'},{id:'telecom',label:'Telekom'},{id:'informatics',label:'Informatikë'}].map(x=><button key={x.id} className={tab===x.id?'active':''} onClick={()=>setTab(x.id)}>{x.label}</button>)}</div>
  {tab==='electronic'&&<><article className="native-tool-card"><div className="native-tool-heading"><span className="native-tool-icon"><Zap/></span><div><b>Ligji i Ohmit</b><small>V = I × R · P = V × I</small></div></div><div className="native-tool-fields">{field('Tensioni',voltage,setVoltage,'V')}{field('Rezistenca',resistance,setResistance,'Ω')}</div><div className="native-tool-result"><span>Rryma</span><b>{r>0?fmt(v/r*1000)+' mA':'—'}</b></div><div className="native-tool-result"><span>Fuqia</span><b>{r>0?fmt(v*v/r)+' W':'—'}</b></div></article><article className="native-tool-card"><b>Rezistenca ekuivalente</b><small>Rₛ = R₁ + R₂ + R₃ · Rₚ = 1 / Σ(1/R)</small><div className="native-tool-fields">{field('R₁',r1,setR1,'Ω')}{field('R₂',r2,setR2,'Ω')}{field('R₃',r3,setR3,'Ω')}</div><div className="native-tool-result"><span>Lidhje në seri</span><b>{fmt(a+b+d)} Ω</b></div><div className="native-tool-result"><span>Lidhje paralele</span><b>{fmt(par)} Ω</b></div></article><article className="native-tool-card"><b>Qarku RC – konstanta kohore</b><small>τ = R × C</small><div className="native-tool-fields">{field('Rezistenca',capR,setCapR,'Ω')}{field('Kapaciteti',capC,setCapC,'µF')}</div><div className="native-tool-result"><span>Konstanta τ</span><b>{fmt(cr*cc/1000)+' ms'}</b></div></article></>}
  {tab==='electrical'&&<><article className="native-tool-card"><b>Fuqia elektrike</b><small>P = V × I · E = P × t</small><div className="native-tool-fields">{field('Tensioni',voltage,setVoltage,'V')}{field('Rryma',current,setCurrent,'A')}</div><div className="native-tool-result"><span>Fuqia aktive</span><b>{fmt(v*i)+' W'}</b></div><div className="native-tool-result"><span>Energjia për 1 orë</span><b>{fmt(v*i/1000)+' kWh'}</b></div></article><article className="native-tool-card"><b>Konvertues njësish</b><div className="native-tool-result"><span>{fmt(v)+' V në mV'}</span><b>{fmt(v*1000)+' mV'}</b></div><div className="native-tool-result"><span>{fmt(i)+' A në mA'}</span><b>{fmt(i*1000)+' mA'}</b></div><div className="native-tool-result"><span>{fmt(r)+' Ω në kΩ'}</span><b>{fmt(r/1000)+' kΩ'}</b></div></article></>}
  {tab==='telecom'&&<><article className="native-tool-card"><b>Frekuencë, periodë dhe gjatësi vale</b><small>T = 1/f · λ = c/f</small>{field('Frekuenca',frequency,setFrequency,'Hz')}{field('Shpejtësia e valës',speed,setSpeed,'m/s')}<div className="native-tool-result"><span>Perioda</span><b>{f>0?fmt(1000/f)+' ms':'—'}</b></div><div className="native-tool-result"><span>Gjatësia e valës</span><b>{f>0?fmt(sp/f)+' m':'—'}</b></div></article><article className="native-tool-card"><b>Raporti në decibel</b><small>dB = 20 log₁₀(V₂/V₁)</small><div className="native-tool-fields">{field('V₂',dbA,setDbA,'V')}{field('V₁',dbB,setDbB,'V')}</div><div className="native-tool-result"><span>Raporti</span><b>{n(dbA)>0&&n(dbB)>0?fmt(20*Math.log10(n(dbA)/n(dbB)))+' dB':'—'}</b></div></article></>}
  {tab==='informatics'&&<><article className="native-tool-card"><b>Konvertues binar</b><small>Bazë 2 → bazë 10 dhe 16</small>{field('Numri binar',binary,setBinary,'0/1')}<div className="native-tool-result"><span>Decimal</span><b>{Number.isFinite(binaryValue)?binaryValue:'Kontrollo shifrat'}</b></div><div className="native-tool-result"><span>Hexadecimal</span><b>{Number.isFinite(binaryValue)?'0x'+binaryValue.toString(16).toUpperCase():'—'}</b></div></article><article className="native-tool-card"><b>Konvertues i të dhënave</b><div className="native-tool-result"><span>1 byte</span><b>8 bit</b></div><div className="native-tool-result"><span>1 KiB</span><b>1 024 byte</b></div><div className="native-tool-result"><span>1 MiB</span><b>1 024 KiB</b></div><div className="native-tool-result"><span>1 GiB</span><b>1 024 MiB</b></div></article></>}
 </div>
}
function NativeStudentApp(){
 const [page,setPage]=useState<NativePage>('home'),[drawer,setDrawer]=useState(false),[query,setQuery]=useState('')
 const pageStack=useRef<NativePage[]>([])
 const [tasks,setTasks]=useState<any[]>([])
 const [taskTitle,setTaskTitle]=useState(''),[taskSubject,setTaskSubject]=useState(''),[taskDue,setTaskDue]=useState('')
 const [taskNotice,setTaskNotice]=useState(''),[taskBusy,setTaskBusy]=useState(false),[taskLoading,setTaskLoading]=useState(false),[taskOwnerId,setTaskOwnerId]=useState<string|null>(null)
 const loadTasks=async()=>{if(!studentSupabase)return;setTaskLoading(true);try{const {data:{user}}=await studentSupabase.auth.getUser();setTaskOwnerId(user?.id||null);const {data,error}=await studentSupabase.from('student_tasks').select('*').order('created_at',{ascending:false}).limit(100);if(error)throw error;setTasks(data||[])}catch(e:any){setTaskNotice(e?.message||'Detyrat nuk u ngarkuan.')}finally{setTaskLoading(false)}}
 useEffect(()=>{if(page==='tasks')void loadTasks()},[page])
 const addTask=async(e:FormEvent)=>{e.preventDefault();if(!studentSupabase||!profile||!taskTitle.trim())return;setTaskBusy(true);setTaskNotice('');try{const {data:{user}}=await studentSupabase.auth.getUser();if(!user)throw new Error('Hyr në llogarinë studentore për të publikuar detyrë.');const {error}=await studentSupabase.from('student_tasks').insert({user_id:user.id,title:taskTitle.trim(),subject:taskSubject.trim()||null,due_date:taskDue||null,student_name:profile.full_name,branch:profile.branch,study_year:profile.study_year});if(error)throw error;setTaskTitle('');setTaskSubject('');setTaskDue('');setTaskNotice('Detyra u publikua për studentët e tjerë.');await loadTasks()}catch(e:any){setTaskNotice(e?.message||'Detyra nuk u publikua.')}finally{setTaskBusy(false)}}
 const deleteTask=async(id:string)=>{if(!studentSupabase)return;const {error}=await studentSupabase.from('student_tasks').delete().eq('id',id);if(!error)setTasks(v=>v.filter(t=>t.id!==id));else setTaskNotice(error.message)}
 const [profile,setProfile]=useState<{full_name:string;branch:string;study_year:number}|null>(null)
 const [projects,setProjects]=useState<Project[]>([]),[projectLoading,setProjectLoading]=useState(false),[selectedProject,setSelectedProject]=useState<Project|null>(null)
 useEffect(()=>{
  let live=true
  const sync=async()=>{
   const client=studentSupabase
   if(!client)return
   const {data:{user}}=await client.auth.getUser()
   if(!user){if(live)setProfile(null);return}
   const {data}=await client.from('student_profiles').select('full_name,branch,study_year').eq('user_id',user.id).maybeSingle()
   if(live)setProfile(data||null)
  }
  void sync()
  const sub=studentSupabase?.auth.onAuthStateChange(()=>{void sync()}).data.subscription
  return()=>{live=false;sub?.unsubscribe()}
 },[])
 useEffect(()=>{if(page!=='projects')return;let live=true;setProjectLoading(true);getApprovedProjects().then(rows=>{if(live)setProjects(rows)}).catch(()=>{if(live)setProjects([])}).finally(()=>{if(live)setProjectLoading(false)});return()=>{live=false}},[page])
 const navigate=(next:NativePage)=>{if(next!==page)pageStack.current.push(page);window.history.pushState({nativePage:next},'',`#app-${next}`);setPage(next);setDrawer(false);window.scrollTo({top:0,behavior:'smooth'})}
 useEffect(()=>{const onBack=()=>{setDrawer(false);const target=(window.history.state as any)?.nativePage as NativePage|undefined;setPage(target||'home')};window.history.replaceState({nativePage:'home'},'',window.location.pathname+'#app-home');window.addEventListener('popstate',onBack);return()=>window.removeEventListener('popstate',onBack)},[])
 useEffect(()=>{if((window as any).Capacitor?.isNativePlatform?.()!==true)return;let handle:any;let active=true;CapacitorApp.addListener('backButton',()=>{if(drawer){setDrawer(false);return}const previous=pageStack.current.pop();if(previous){setPage(previous);window.history.replaceState({nativePage:previous},'',`#app-${previous}`);window.scrollTo({top:0,behavior:'smooth'});return}if(page!=='home'){setPage('home');window.scrollTo({top:0,behavior:'smooth'});return}void CapacitorApp.exitApp()}).then(h=>{handle=h;if(!active)void h.remove()});return()=>{active=false;if(handle)void handle.remove()}},[drawer,page])
 const title=nativeNavigation.find(x=>x.id===page)?.label||'Vectorbase'
 const filteredProjects=projects.filter(p=>[p.title,p.description||'',...(p.technologies||[])].join(' ').toLowerCase().includes(query.toLowerCase()))
 const branchLabel=profile?.branch||'Zgjidh degën në profil'
 return <div className="native-app">
  <header className="native-topbar"><button className="native-icon-button" onClick={()=>setDrawer(true)} aria-label="Hap menunë"><Menu/></button><div className="native-brand"><span className="native-brand-mark"><Layers3/></span><span>VECTORBASE<small>FOR ENGINEERING</small></span></div><button className="native-icon-button native-bell" onClick={()=>navigate('profile')} aria-label="Profili"><UserCircle/></button></header>
  {drawer&&<div className="native-drawer-backdrop" onClick={()=>setDrawer(false)}><aside className="native-drawer" onClick={e=>e.stopPropagation()}><div className="native-drawer-head"><div className="native-brand"><span className="native-brand-mark"><Layers3/></span><span>VECTORBASE<small>STUDENT SPACE</small></span></div><button className="native-icon-button" onClick={()=>setDrawer(false)}><X/></button></div><div className="native-drawer-user"><span className="native-avatar">{profile?.full_name?.split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase()||'ST'}</span><div><b>{profile?.full_name||'Hapësira studentore'}</b><small>{branchLabel}{profile?' · Viti '+profile.study_year:''}</small></div></div>{['KRYESORE','STUDIMI','KOMUNITETI','MJETET','LLOGARIA'].map(group=><div className="native-menu-group" key={group}><small>{group}</small>{nativeNavigation.filter(item=>item.group===group).map(item=><button key={item.id} className={page===item.id?'active':''} onClick={()=>navigate(item.id)}><item.icon size={19}/><span>{item.label}</span><ChevronRight size={15}/></button>)}</div>)}<div className="native-drawer-foot"><p>Njohuri që frymëzojnë, ide që transformojnë.</p><a href="https://github.com/EletroHub/EletroHub/releases/download/student-apk/Vectorbase-Student.apk" download="Vectorbase-Student.apk"><Download size={15}/> Shkarko aplikacionin Android</a></div></aside></div>}
  <main className="native-main">
   {page==='home'&&<><section className="native-welcome"><div><span className="native-kicker">HAPËSIRA JOTE AKADEMIKE</span><h1>{profile?'Mirë se u ktheve,':'Mirë se erdhe në'}<br/><em>{profile?.full_name?.split(' ')[0]||'Vectorbase'}.</em></h1><p>{profile?profile.branch+' · Bachelor · Viti '+profile.study_year:'Një platformë për studentët e inxhinierisë në Shqipëri.'}</p></div><span className="native-welcome-symbol">∑</span></section><label className="native-search"><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Kërko lëndë, projekte, materiale…"/><span>/</span></label><section className="native-quick-grid">{[{id:'materials' as NativePage,label:'Materialet studentore',sub:'Leksione, seminare dhe teza',icon:BookOpen,tone:'blue'},{id:'contributions' as NativePage,label:'Ndaj materiale',sub:'Ndihmo studentët e tjerë',icon:UploadCloud,tone:'green'},{id:'projects' as NativePage,label:'Projektet',sub:'Punime të komunitetit',icon:FolderOpen,tone:'red'},{id:'tasks' as NativePage,label:'Detyrat',sub:'Publiko detyra për të tjerët',icon:PlusCircle,tone:'green'},{id:'resources' as NativePage,label:'Detyra, kurse & laboratorë',sub:'Arkivi i përbashkët për të gjitha vitet',icon:ClipboardList,tone:'blue'},{id:'tools' as NativePage,label:'Mjete inxhinierike',sub:'Mjete për katër degët',icon:Wrench,tone:'blue'}].map(item=><button key={item.id} className={'native-quick-card '+item.tone} onClick={()=>navigate(item.id)}><span><item.icon/></span><b>{item.label}</b><small>{item.sub}</small><ChevronRight/></button>)}</section><section className="native-home-panel"><div className="native-panel-heading"><div><span className="native-kicker">STUDENT COMMUNITY</span><h2>Hapësira e studimit</h2></div></div><StudentFeatures/><button className="native-secondary-action" onClick={()=>navigate('materials')}><BookOpen size={16}/> Materialet studentore <ChevronRight size={16}/></button></section></>}
   {page==='materials'&&<><StudentContributions/><StudyLibrary key="materials" initialTab="lecture"/></>}
   {page==='resources'&&<section className="native-page-section"><GlobalStudyResources/></section>}
   {page==='contributions'&&<StudentContributions/>}
   {page==='projects'&&<>{selectedProject?<section className="native-page-section native-project-detail"><button type="button" className="native-secondary-action" onClick={()=>setSelectedProject(null)}>← Kthehu te projektet</button>{selectedProject.preview_image_url&&<img className="native-project-detail-cover" src={selectedProject.preview_image_url} alt={selectedProject.title}/>}<span className="native-kicker">PROJECT DETAILS / VECTORBASE</span><h2>{selectedProject.title}</h2>{selectedProject.description&&<p>{selectedProject.description}</p>}<div className="tags">{(selectedProject.technologies||[]).map(t=><span key={t}>{t}</span>)}</div>{(selectedProject.demo_url||selectedProject.docs_url)&&<a className="native-primary-action" href={selectedProject.demo_url||selectedProject.docs_url||undefined} target="_blank" rel="noreferrer"><Download size={17}/> Hap / shkarko skedarin e projektit</a>}{selectedProject.source_url&&<a className="native-secondary-action" href={selectedProject.source_url} target="_blank" rel="noreferrer"><Github size={17}/> Shiko burimin</a>}</section>:<><section className="native-page-section"><div className="native-section-title"><span className="native-kicker">STUDENT PROJECT ARCHIVE</span><h2>Projektet e komunitetit</h2><p>Shiko projektet e publikuara nga platforma.</p></div><label className="native-search"><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Kërko projekt…"/></label>{projectLoading?<p className="native-empty">Po ngarkohen projektet…</p>:filteredProjects.length?<div className="native-project-grid">{filteredProjects.map((p,i)=><Card key={p.id} p={p} index={i} onOpen={()=>{setSelectedProject(p);void trackStudentActivity(studentSupabase,'project_open',{entityId:p.id,entityTitle:p.title})}}/>)}</div>:<p className="native-empty">Nuk ka projekte të publikuara që përputhen me kërkimin.</p>}</section><StudentContributions initialKind="project" filterType="project"/></>}</>}
   {page==='tasks'&&<section className="native-page-section"><div className="native-section-title"><span className="native-kicker">DETYRA PËR KOMUNITETIN</span><h2>Ndaj një detyrë</h2><p>Publiko ushtrime ose detyra që mund t’u shërbejnë studentëve të tjerë. Postimet shfaqen për studentët me llogari aktive.</p></div><form className="native-task-form" onSubmit={addTask}><label>Titulli i detyrës<input required maxLength={160} value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} placeholder="p.sh. Ushtrime për provimin e Fizikës 1"/></label><div className="native-task-form-row"><label>Lënda<input maxLength={100} value={taskSubject} onChange={e=>setTaskSubject(e.target.value)} placeholder="p.sh. Fizikë 1"/></label><label>Afati<input type="date" value={taskDue} onChange={e=>setTaskDue(e.target.value)}/></label></div><button className="native-primary-action" type="submit" disabled={taskBusy||!profile}>{taskBusy?'Duke publikuar…':<><PlusCircle size={18}/> Publiko për studentët</>}</button>{!profile&&<small>Hyr me llogarinë studentore për të publikuar detyrë.</small>}</form>{taskNotice&&<p className="native-task-notice">{taskNotice}</p>}<div className="native-contribution-list"><h3>Detyrat e publikuara</h3>{taskLoading?<p className="native-empty">Po ngarkohen detyrat…</p>:tasks.length?tasks.map(task=><article className="native-contribution-row" key={task.id}><span className="native-contribution-icon"><BookOpen/></span><div><b>{task.title}</b><small>{task.subject||'Pa lëndë'} · {task.student_name||'Student'} · {task.branch||'Inxhinieri'}{task.due_date?' · Afati: '+new Date(task.due_date+'T12:00:00').toLocaleDateString('sq-AL'):''}</small></div>{task.user_id===taskOwnerId&&<button onClick={()=>void deleteTask(task.id)} aria-label="Fshi detyrën"><Trash2 size={16}/></button>}</article>):<p className="native-empty">Nuk ka ende detyra të publikuara.</p>}</div></section>}
   {page==='tools'&&<EngineeringTools/>}
   {page==='community'&&<section className="native-page-section"><div className="native-section-title"><span className="native-kicker">VECTORBASE COMMUNITY</span><h2>Grupi dhe komunikimi</h2><p>Vetëm biseda me administratorin dhe grupi i studentëve.</p></div><StudentFeatures mode="community"/></section>}
   {page==='profile'&&<section className="native-page-section"><div className="native-section-title"><span className="native-kicker">LLOGARIA</span><h2>Profili dhe cilësimet</h2><p>Menaxho hyrjen dhe preferencat e llogarisë.</p></div><StudentFeatures mode="account"/></section>}

  </main>
  <footer className="native-contact-footer">
   <span className="native-kicker">KONTAKTO ADMINISTRATORIN</span>
   <p>Ke pyetje ose ke nevojë për ndihmë? Na shkruaj drejtpërdrejt.</p>
   <a href="mailto:Vectorbaseforstudents@gmail.com"><Mail size={17}/> Vectorbaseforstudents@gmail.com</a>
  </footer>
  <nav className="native-bottom-nav">{[{id:'home' as NativePage,label:'Kreu',icon:HomeIcon},{id:'materials' as NativePage,label:'Studimi',icon:BookOpen},{id:'projects' as NativePage,label:'Projekte',icon:FolderOpen},{id:'community' as NativePage,label:'Grupi',icon:Users},{id:'profile' as NativePage,label:'Profili',icon:UserCircle}].map(item=><button key={item.id} className={page===item.id?'active':''} onClick={()=>navigate(item.id)}><item.icon/><span>{item.label}</span></button>)}</nav>
 </div>
}

export default function App(){
 const location=useLocation()
 const standalone=location.pathname.startsWith('/admin-app')
 // Keep the administrator application isolated, and use the same student shell on web and Android.
 if(import.meta.env.VITE_APP_MODE==='admin')return <Admin standalone/>
 if(standalone)return <Routes><Route path="/admin-app" element={<Admin standalone/>}/><Route path="*" element={<Admin standalone/>}/></Routes>
 if(location.pathname.startsWith('/admin'))return <><Header/><Routes><Route path="/admin" element={<Admin/>}/><Route path="/admin-app" element={<Admin standalone/>}/></Routes></>
 if(location.pathname.startsWith('/project/'))return <><Header/><Routes><Route path="/project/:id" element={<Detail/>}/></Routes></>
 return <NativeStudentApp/>
}
