import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Routes, Route, Link, NavLink, useParams } from 'react-router-dom'
import { ArrowUpRight, ArrowDownRight, Search, Layers3, Github, ExternalLink, BookOpen, LogIn, LogOut, RefreshCw, Sparkles, Globe2, Code2, Orbit, GraduationCap } from 'lucide-react'
import { supabase, isSupabaseConfigured } from './lib/supabase'
import { getApprovedProjects } from './lib/projects'
import type { Project } from './types'

const categories = ['Të gjitha', 'Portofol', 'E-commerce', 'Dashboard', 'Landing page', 'Blog', 'SaaS']

function Header() {
  return <header className="header">
    <Link to="/" className="brand"><span className="brand-mark"><Layers3 size={19}/></span><span>WEB<span className="brand-light">VAULT</span><i>.</i></span></Link>
    <nav><NavLink to="/">Eksploro</NavLink><a href="/#categories">Kategoritë</a><a href="/#about">Rreth nesh</a></nav>
    <Link className="admin-link" to="/admin"><LogIn size={15}/> <span>Admin</span></Link>
  </header>
}
function Footer() {
  return <footer id="about" className="footer">
    <div className="footer-main">
      <div className="footer-brand"><Link to="/" className="brand"><span className="brand-mark"><Layers3 size={18}/></span><span>WEB<span className="brand-light">VAULT</span><i>.</i></span></Link><p>Një arkiv digjital për ide të mëdha.<br/>Zbulo. Mëso. Ndërto.</p></div>
      <div className="footer-links"><span className="footer-label">PLATFORMA</span><a href="/#categories">Koleksioni</a><Link to="/admin">Administrimi</Link></div>
      <div className="footer-links"><span className="footer-label">KONCEPTI</span><span>Projekte të kuruara</span><span>Burime të hapura</span></div>
    </div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} WEBVAULT</span><span className="ownership">Created by <b>Ledjan Bitri</b> &amp; <b>Klodjan Kopaci</b>. All rights reserved.</span><span className="footer-status"><i/> PLATFORM ONLINE</span></div>
  </footer>
}
function Card({p,index}:{p:Project;index:number}) {
  return <article className="card" style={{animationDelay: `${index*70}ms`}}>
    <Link to={'/project/'+(p.slug||p.id)} className="preview">
      {p.preview_image_url?<img src={p.preview_image_url} alt={p.title}/>:<div className="preview-art"><span className="preview-orbit"/><span className="preview-code"><Code2 size={30}/></span><small>WEBVAULT / PROJECT</small></div>}
      <span className="preview-open"><ArrowUpRight size={17}/></span>
    </Link>
    <div className="card-content"><div className="card-meta"><small>{p.license_name||'Licenca e pakonfirmuar'}</small><span>#{String(index+1).padStart(3,'0')}</span></div>
      <h3><Link to={'/project/'+(p.slug||p.id)}>{p.title}</Link></h3><p>{p.description||'Përshkrimi nuk është shtuar ende.'}</p>
      <div className="tags">{(p.technologies||[]).slice(0,4).map(t=><span key={t}>{t}</span>)}</div>
      <Link className="more" to={'/project/'+(p.slug||p.id)}>Shiko projektin <ArrowUpRight size={15}/></Link>
    </div>
  </article>
}

type StudySubject = { id: string; name: string; semester: number; sort_order: number }
type StudyMaterial = { id: string; subject_id: string; title: string; material_type: 'lecture'|'seminar'|'exam'; description: string|null; file_url: string|null; academic_year: string|null }

function StudyLibrary() {
  const [tab,setTab]=useState<'lessons'|'exams'>('lessons')
  const [subjects,setSubjects]=useState<StudySubject[]>([])
  const [materials,setMaterials]=useState<StudyMaterial[]>([])
  const [selected,setSelected]=useState<string|null>(null)
  const [loading,setLoading]=useState(true)
  const [semester,setSemester]=useState(1)
  const [error,setError]=useState('')
  useEffect(()=>{
    if(!supabase){setLoading(false);return}
    Promise.all([
      supabase.from('study_subjects').select('id,name,semester,sort_order').eq('is_active',true).order('sort_order'),
      supabase.from('study_materials').select('id,subject_id,title,material_type,description,file_url,academic_year').eq('is_published',true).order('sort_order')
    ]).then(([s,m])=>{
      if(s.error) throw s.error
      if(m.error) throw m.error
      setSubjects((s.data||[]) as StudySubject[])
      setMaterials((m.data||[]) as StudyMaterial[])
    }).catch(e=>setError(e.message||'Nuk u ngarkuan materialet.')).finally(()=>setLoading(false))
  },[])
  const visibleSubjects=subjects.filter(s=>s.semester===semester)
  const shownMaterials=materials.filter(m=>m.subject_id===selected && (tab==='exams'?m.material_type==='exam':m.material_type!=='exam'))
  return <section className="study-library" id="study-library">
    <div className="study-heading"><div><div className="section-kicker">02 — STUDENT RESOURCE CENTER</div><h2>Materialet e <em>studimit.</em></h2><p>Leksione, seminare dhe teza të organizuara sipas lëndëve të Inxhinierisë Elektronike.</p></div><div className="study-mark"><BookOpen size={25}/><span>YEAR 01<br/>ELECTRONICS</span></div></div>
    <div className="study-tabs">
      <button className={tab==='lessons'?'active':''} onClick={()=>{setTab('lessons');setSelected(null)}}><BookOpen size={17}/> Leksione &amp; Seminare</button>
      <button className={tab==='exams'?'active':''} onClick={()=>{setTab('exams');setSelected(null)}}><GraduationCap size={18}/> Teza provimesh</button>
    </div>
    <div className="semester-switch"><span>SEMESTRI</span><button className={semester===1?'active':''} onClick={()=>{setSemester(1);setSelected(null)}}>01</button><button className={semester===2?'active':''} onClick={()=>{setSemester(2);setSelected(null)}}>02</button></div>
    {error&&<p className="notice error">{error}</p>}
    {loading?<div className="study-empty">Duke ngarkuar materialet...</div>:<div className="study-layout">
      <div className="subject-list"><div className="study-list-label">ZGJIDH LËNDËN <span>{visibleSubjects.length.toString().padStart(2,'0')}</span></div>
        {visibleSubjects.length?visibleSubjects.map((s,i)=><button key={s.id} className={selected===s.id?'selected':''} onClick={()=>setSelected(selected===s.id?null:s.id)}><span className="subject-number">{String(i+1).padStart(2,'0')}</span><span>{s.name}</span><ArrowUpRight size={16}/></button>):<p className="study-empty small">Lëndët e këtij semestri do të shtohen së shpejti.</p>}
      </div>
      <div className="material-panel">
        {!selected?<div className="material-placeholder"><Layers3 size={30}/><h3>Zgjidh një lëndë</h3><p>Hap lëndën për të parë {tab==='exams'?'teza provimesh':'leksionet dhe seminaret'} e disponueshme.</p></div>:
          <><div className="material-panel-head"><div><span className="section-kicker">{tab==='exams'?'EXAM ARCHIVE':'COURSE MATERIALS'}</span><h3>{subjects.find(s=>s.id===selected)?.name}</h3></div><span className="material-total">{shownMaterials.length.toString().padStart(2,'0')} MATERIALE</span></div>
          {shownMaterials.length?<div className="material-list">{shownMaterials.map(m=><article className="material-item" key={m.id}><span className="material-icon">{m.material_type==='lecture'?<BookOpen size={18}/>:m.material_type==='seminar'?<Code2 size={18}/>:<GraduationCap size={18}/>}</span><div className="material-info"><b>{m.title}</b><span>{m.material_type==='lecture'?'LEKSION':m.material_type==='seminar'?'SEMINAR':'TEZË'}{m.academic_year?' · '+m.academic_year:''}</span>{m.description&&<p>{m.description}</p>}</div>{m.file_url?<a className="download-material" href={m.file_url} target="_blank" rel="noreferrer">Hap <ArrowUpRight size={15}/></a>:<span className="coming-soon">SË SHPEJTI</span>}</article>)}</div>:<div className="study-empty small">Ende nuk ka materiale të publikuara në këtë kategori. Do t'i shtojmë sapo të ngarkohen dokumentet.</div>}
          </>}
      </div>
    </div>}
  </section>
}


function Home() {
  const [items,setItems]=useState<Project[]>([]),[loading,setLoading]=useState(true),[query,setQuery]=useState(''),[cat,setCat]=useState('Të gjitha'),[error,setError]=useState('')
  useEffect(()=>{getApprovedProjects().then(setItems).catch(e=>setError(e.message||'Gabim gjatë leximit nga Supabase.')).finally(()=>setLoading(false))},[])
  const filtered=useMemo(()=>items.filter(p=>{const q=query.toLowerCase();const hay=[p.title,p.description,...(p.technologies||[]),...(p.category_names||[])].join(' ').toLowerCase();return hay.includes(q)&&(cat==='Të gjitha'||(p.category_names||[]).some(x=>x.toLowerCase()===cat.toLowerCase()))}),[items,query,cat])
  return <>
    <section className="hero">
      <div className="hero-grid"/>
      <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> ARKIVA E PROJEKTEVE DIGJITALE <span className="eyebrow-line"/></div>
        <h1>Ide që bëhen<br/><em>realitet digjital.</em></h1>
        <p className="hero-description">WEBVAULT është një hapësirë ku studentët mund të gjejnë leksione, materiale seminaresh dhe teza provimesh të viteve të ndryshme. Në fazën e parë, materialet do të organizohen sipas lëndëve të vitit të parë të Inxhinierisë Elektronike: Fizikë 1, Algjebër dhe Gjeometri Analitike, Elemente Informatike dhe Analizë Matematike 1. Për semestrin e dytë, koleksioni do të zgjerohet edhe me materiale për lëndët e tjera.</p>
        <label className="search"><Search size={19}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Kërko projekte, teknologji, ide..."/><kbd>↵</kbd></label>
        <div className="hero-actions"><a className="primary-action" href="#categories">Eksploro koleksionin <ArrowDownRight size={17}/></a><span><Globe2 size={15}/> Burime nga komuniteti open-source</span></div>
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="art-glow"/>
        <div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/>
        <div className="art-window">
          <div className="window-top"><div className="window-dots"><i/><i/><i/></div><span>WEBVAULT / DISCOVER</span><Orbit size={15}/></div>
          <div className="window-body"><div className="window-kicker">YOUR NEXT BIG IDEA</div><div className="window-title">Build beyond<br/><em>the ordinary.</em></div><div className="window-lines"><i/><i/><i/></div>
            <div className="window-preview-row"><div className="mini-preview mini-one"><Code2 size={22}/></div><div className="mini-preview mini-two"><Layers3 size={22}/></div><div className="mini-preview mini-three"><Globe2 size={22}/></div></div>
            <div className="window-foot"><span>CURATED DIGITAL PROJECTS</span><span>001 — ∞</span></div>
          </div>
        </div>
        <div className="floating-chip chip-top"><Sparkles size={14}/> IDEAS START HERE</div><div className="floating-chip chip-bottom"><span className="chip-pulse"/> OPEN SOURCE / OPEN POSSIBILITIES</div>
      </div>
      <div className="hero-bottom"><span>01 / DISCOVER</span><span>02 / EXPLORE</span><span>03 / CREATE</span><span className="scroll-cue">SCROLL TO EXPLORE ↓</span></div>
    </section>
    <div className="ticker"><div>DISCOVER <i>✳</i> BUILD <i>✳</i> CREATE <i>✳</i> REPEAT <i>✳</i> DISCOVER <i>✳</i> BUILD <i>✳</i> CREATE <i>✳</i> REPEAT <i>✳</i></div></div>
    <StudyLibrary/>
    <main id="categories" className="catalog"><div className="section-intro"><div><div className="section-kicker">01 — THE COLLECTION</div><h2>Gjej pikën <em>e nisjes.</em></h2><p>Një koleksion që rritet vazhdimisht me projekte dhe ide të reja.</p></div><div className="collection-count"><b>{String(items.length).padStart(2,'0')}</b><span>PROJEKTE<br/>NË ARKIV</span></div></div>
      <div className="catalog-toolbar"><div className="filters">{categories.map(c=><button className={cat===c?'active':''} key={c} onClick={()=>setCat(c)}>{c}</button>)}</div><span className="result-count">{filtered.length} REZULTATE <i/></span></div>
      {!isSupabaseConfigured&&<p className="notice">Konfigurimi i Supabase mungon. Shto çelësat në variablat e mjedisit.</p>}{error&&<p className="notice error">{error}</p>}
      {loading?<p className="empty">Duke ngarkuar koleksionin...</p>:filtered.length?<div className="grid">{filtered.map((p,i)=><Card key={p.id} p={p} index={i}/>)}</div>:<div className="empty"><Layers3 size={32}/><h3>Koleksioni po pret projektet e para.</h3><p>Projektet e aprovuara në Supabase do të shfaqen automatikisht këtu.</p></div>}
      <div className="catalog-note"><span>WEBVAULT / INDEX</span><span>Një arkiv i hapur për krijuesit e së ardhmes <ArrowUpRight size={14}/></span></div>
    </main><Footer/>
  </>
}
function Detail() {
 const {id}=useParams(),[p,setP]=useState<Project|null>(null),[loading,setLoading]=useState(true)
 useEffect(()=>{let live=true;(async()=>{if(!supabase||!id){setLoading(false);return}const cols='id,title,slug,description,source_url:repository_url,demo_url,docs_url:documentation_url,preview_image_url:thumbnail_url,technologies,license_name,created_at,updated_at';let r=await supabase.from('projects').select(cols).eq('id',id).eq('status','approved').maybeSingle();if(!r.data)r=await supabase.from('projects').select(cols).eq('slug',id).eq('status','approved').maybeSingle();if(live)setP(r.data as Project|null);setLoading(false)})();return()=>{live=false}},[id])
 if(loading)return <main className="empty">Duke ngarkuar...</main>
 if(!p)return <main className="empty"><h2>Projekti nuk u gjet.</h2><Link to="/">Kthehu te katalogu</Link></main>
 return <><main className="detail"><Link to="/" className="back-link">← Kthehu te koleksioni</Link><div className="section-kicker">PROJECT DETAILS / WEBVAULT</div><h1>{p.title}</h1><p>{p.description}</p><div className="tags">{(p.technologies||[]).map(t=><span key={t}>{t}</span>)}</div><div className="actions">{p.source_url&&<a href={p.source_url} target="_blank" rel="noreferrer"><Github/> Shiko burimin <ExternalLink/></a>}{p.demo_url&&<a href={p.demo_url} target="_blank" rel="noreferrer">Hap demonstrimin <ArrowUpRight/></a>}{p.docs_url&&<a href={p.docs_url} target="_blank" rel="noreferrer"><BookOpen/> Dokumentacioni</a>}</div><p className="notice">Licenca: {p.license_name||'E pakonfirmuar'}</p></main><Footer/></>
}
function Admin() {
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[user,setUser]=useState<any>(null),[message,setMessage]=useState('')
 useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>setUser(data.session?.user||null));const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setUser(s?.user||null));return()=>subscription.unsubscribe()},[])
 async function login(e:FormEvent){e.preventDefault();if(!supabase)return;const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error)setMessage(error.message);else if(data.user?.app_metadata?.role!=='admin'){await supabase.auth.signOut();setMessage('Kjo llogari nuk ka rolin admin.')}else setMessage('Hyrja u krye me sukses.')}
 async function logout(){await supabase?.auth.signOut();setUser(null)}
 const admin=user?.app_metadata?.role==='admin'
 return <><main className="detail"><div className="section-kicker">WEBVAULT / CONTROL CENTER</div><h1>Administrimi</h1>{admin?<section className="admin-box"><p>Je identifikuar si administrator.</p><p>Sinkronizimi automatik nuk është aktivizuar ende. Butoni do të aktivizohet pasi të vendoset funksioni server-side.</p><button disabled><RefreshCw/> PËRDITËSO TANI</button><button onClick={logout}><LogOut/> Dil</button></section>:<form className="login" onSubmit={login}><h2>Hyr si administrator</h2><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Fjalëkalimi<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button type="submit">Hyr <ArrowUpRight/></button>{message&&<p>{message}</p>}</form>}</main><Footer/></>
}
export default function App(){return <><Header/><Routes><Route path="/" element={<Home/>}/><Route path="/project/:id" element={<Detail/>}/><Route path="/admin" element={<Admin/>}/></Routes></>}
