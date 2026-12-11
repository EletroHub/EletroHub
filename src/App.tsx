import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Routes, Route, Link, NavLink, useParams } from 'react-router-dom'
import { ArrowUpRight, Search, Layers3, Github, ExternalLink, BookOpen, LogIn, LogOut, RefreshCw, ShieldCheck } from 'lucide-react'
import { supabase, isSupabaseConfigured } from './lib/supabase'
import { getApprovedProjects } from './lib/projects'
import type { Project } from './types'

const categories = ['Të gjitha', 'Portofol', 'E-commerce', 'Dashboard', 'Landing page', 'Blog', 'SaaS']

function Header() {
  return <header className="header"><Link to="/" className="brand"><Layers3/> WEBVAULT</Link><nav><NavLink to="/">Eksploro</NavLink><a href="/#categories">Kategoritë</a><a href="/#about">Rreth platformës</a></nav><Link className="admin-link" to="/admin"><LogIn size={16}/> Admin</Link></header>
}
function Footer() { return <footer id="about"><b>WEBVAULT</b><span>Një pikënisje për ide dhe projekte digjitale.</span><small>© 2026 WEBVAULT</small></footer> }
function Card({p}:{p:Project}) {
  return <article className="card"><Link to={'/project/'+(p.slug||p.id)} className="preview">{p.preview_image_url?<img src={p.preview_image_url} alt={p.title}/>:<Layers3 size={42}/>}</Link><div className="card-content"><small>{p.license_name||'Licenca e pakonfirmuar'}</small><h3><Link to={'/project/'+(p.slug||p.id)}>{p.title}</Link></h3><p>{p.description||'Përshkrimi nuk është shtuar ende.'}</p><div className="tags">{(p.technologies||[]).map(t=><span key={t}>{t}</span>)}</div><Link className="more" to={'/project/'+(p.slug||p.id)}>Shiko projektin <ArrowUpRight size={15}/></Link></div></article>
}
function Home() {
  const [items,setItems]=useState<Project[]>([]),[loading,setLoading]=useState(true),[query,setQuery]=useState(''),[cat,setCat]=useState('Të gjitha'),[error,setError]=useState('')
  useEffect(()=>{getApprovedProjects().then(setItems).catch(e=>setError(e.message||'Gabim gjatë leximit nga Supabase.')).finally(()=>setLoading(false))},[])
  const filtered=useMemo(()=>items.filter(p=>{const q=query.toLowerCase();const hay=[p.title,p.description,...(p.technologies||[]),...(p.category_names||[])].join(' ').toLowerCase();return hay.includes(q)&&(cat==='Të gjitha'||(p.category_names||[]).some(x=>x.toLowerCase()===cat.toLowerCase()))}),[items,query,cat])
  return <><section className="hero"><div className="eyebrow">ARKIVA E PROJEKTEVE DIGJITALE</div><h1>Gjej projektin.<br/><em>Ndërto diçka</em> të madhe.</h1><p>Një bibliotekë e kuruar me website, template dhe projekte web nga burime të ndryshme. Zbulo, krahaso dhe nis ndërtimin tënd.</p><label className="search"><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Kërko projekte, teknologji, ide..."/></label><div className="stats"><b>{items.length.toString().padStart(2,'0')} <small>PROJEKTE</small></b><b>01 <small>ARKIV I HAPUR</small></b><b>∞ <small>MUNDËSI</small></b></div></section><main id="categories" className="catalog"><div className="heading"><div><small>BIBLIOTEKA / 001</small><h2>Eksploro koleksionin.</h2><p>Projekte të zgjedhura për ide dhe zhvillim.</p></div><b>{filtered.length} REZULTATE</b></div><div className="filters">{categories.map(c=><button className={cat===c?'active':''} key={c} onClick={()=>setCat(c)}>{c}</button>)}</div>{!isSupabaseConfigured&&<p className="notice">Konfigurimi i Supabase mungon. Shto çelësat në variablat e mjedisit.</p>}{error&&<p className="notice error">{error}</p>}{loading?<p className="empty">Duke ngarkuar katalogun...</p>:filtered.length?<div className="grid">{filtered.map(p=><Card key={p.id} p={p}/>)}</div>:<div className="empty"><Layers3 size={32}/><h3>Koleksioni po pret projektet e para.</h3><p>Projektet e aprovuara në Supabase do të shfaqen automatikisht këtu.</p></div>}</main><Footer/></>
}
function Detail() {
 const {id}=useParams(),[p,setP]=useState<Project|null>(null),[loading,setLoading]=useState(true)
 useEffect(()=>{let live=true;(async()=>{if(!supabase||!id){setLoading(false);return}const cols='id,title,slug,description,source_url:repository_url,demo_url,docs_url:documentation_url,preview_image_url:thumbnail_url,technologies,license_name,created_at,updated_at';let r=await supabase.from('projects').select(cols).eq('id',id).eq('status','approved').maybeSingle();if(!r.data)r=await supabase.from('projects').select(cols).eq('slug',id).eq('status','approved').maybeSingle();if(live)setP(r.data as Project|null);setLoading(false)})();return()=>{live=false}},[id])
 if(loading)return <main className="empty">Duke ngarkuar...</main>
 if(!p)return <main className="empty"><h2>Projekti nuk u gjet.</h2><Link to="/">Kthehu te katalogu</Link></main>
 return <main className="detail"><Link to="/">← Kthehu te koleksioni</Link><small>PROJECT DETAILS</small><h1>{p.title}</h1><p>{p.description}</p><div className="tags">{(p.technologies||[]).map(t=><span key={t}>{t}</span>)}</div><div className="actions">{p.source_url&&<a href={p.source_url} target="_blank" rel="noreferrer"><Github/> Shiko burimin <ExternalLink/></a>}{p.demo_url&&<a href={p.demo_url} target="_blank" rel="noreferrer">Hap demonstrimin <ArrowUpRight/></a>}{p.docs_url&&<a href={p.docs_url} target="_blank" rel="noreferrer"><BookOpen/> Dokumentacioni</a>}</div><p className="notice">Licenca: {p.license_name||'E pakonfirmuar'}</p></main>
}
function Admin() {
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[user,setUser]=useState<any>(null),[message,setMessage]=useState('')
 useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>setUser(data.session?.user||null));const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setUser(s?.user||null));return()=>subscription.unsubscribe()},[])
 async function login(e:FormEvent){e.preventDefault();if(!supabase)return;const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error)setMessage(error.message);else if(data.user?.app_metadata?.role!=='admin'){await supabase.auth.signOut();setMessage('Kjo llogari nuk ka rolin admin.')}else setMessage('Hyrja u krye me sukses.')}
 async function logout(){await supabase?.auth.signOut();setUser(null)}
 const admin=user?.app_metadata?.role==='admin'
 return <main className="detail"><small>PANELI I ADMINISTRIMIT</small><h1>Administrimi</h1>{admin?<section className="admin-box"><p>Je identifikuar si administrator.</p><p>Sinkronizimi automatik nuk është aktivizuar ende. Butoni do të aktivizohet pasi të vendoset funksioni server-side.</p><button disabled><RefreshCw/> PËRDITËSO TANI</button><button onClick={logout}><LogOut/> Dil</button></section>:<form className="login" onSubmit={login}><h2>Hyr si administrator</h2><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Fjalëkalimi<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button type="submit">Hyr <ArrowUpRight/></button>{message&&<p>{message}</p>}</form>}</main>
}
export default function App(){return <><Header/><Routes><Route path="/" element={<Home/>}/><Route path="/project/:id" element={<Detail/>}/><Route path="/admin" element={<Admin/>}/></Routes></>}
