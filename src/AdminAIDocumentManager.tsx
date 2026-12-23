import { useState } from 'react'
import { supabase } from './lib/supabase'
import { uploadStorageFile } from './lib/storageUpload'
import { Sparkles, UploadCloud, FileText, CheckCircle2, AlertCircle, Trash2, WandSparkles } from 'lucide-react'

type Subject={id:string;name:string;branch:string;study_year:number;semester:number}
type MaterialType='lecture'|'seminar'|'exam'
type ResourceType='assignment'|'course'|'laboratory'|'thesis'
type Destination='material'|'global'
type Item={id:string;file:File;stagingPath:string;title:string;description:string;subjectId:string;branch:string;year:number;materialType:MaterialType;destination:Destination;resourceType:ResourceType;confidence:number;reasoning:string;status:'ready'|'publishing'|'published'|'error';error?:string}
const branches=['Inxhinieri Elektronike','Inxhinieri Informatike','Inxhinieri Telekomunikacioni','Inxhinieri Elektrike']
const materialLabels:Record<MaterialType,string>={lecture:'Leksion',seminar:'Seminar',exam:'Tezë provimi'}
const resourceLabels:Record<ResourceType,string>={assignment:'Detyrë',course:'Kurs',laboratory:'Laborator',thesis:'Tezë ndër vite'}
const safeName=(name:string)=>name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/-+/g,'-').slice(-140)

export function AdminAIDocumentManager(){
 const [subjects,setSubjects]=useState<Subject[]>([])
 const [catalogLoaded,setCatalogLoaded]=useState(false)
 const [items,setItems]=useState<Item[]>([])
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 const [academicYear,setAcademicYear]=useState('2026–2027')
 const [branchFilter,setBranchFilter]=useState(branches[0])
 const [yearFilter,setYearFilter]=useState(1)
 const [semesterFilter,setSemesterFilter]=useState(1)
 const [batchSubjectId,setBatchSubjectId]=useState('')
 const [batchMaterialType,setBatchMaterialType]=useState<MaterialType>('lecture')
 const [progress,setProgress]=useState({done:0,total:0})

 async function loadCatalog(){
  if(!supabase)return
  setBusy(true);setMessage('')
  const {data,error}=await supabase.from('study_subjects').select('id,name,branch,study_year,semester').eq('is_active',true).order('name')
  if(error)setMessage('Nuk u lexua katalogu i lëndëve: '+error.message)
  else{setSubjects((data||[]) as Subject[]);setCatalogLoaded(true);setBatchSubjectId('')}
  setBusy(false)
 }
 function patch(id:string,values:Partial<Item>){setItems(rows=>rows.map(row=>row.id===id?{...row,...values}:row))}
 function applyBatchSettings(){
  if(!batchSubjectId){setMessage('Zgjidh fillimisht lëndën për grupin e dokumenteve.');return}
  const selected=subjects.find(s=>s.id===batchSubjectId)
  if(!selected){setMessage('Lënda e zgjedhur nuk u gjet në katalog. Ngarko përsëri katalogun.');return}
  setItems(rows=>rows.map(row=>row.status==='published'?row:{...row,destination:'material',branch:selected.branch,year:selected.study_year,subjectId:selected.id,materialType:batchMaterialType,status:row.stagingPath?'ready':row.status,error:undefined}))
  setMessage('Të dhënat e grupit u aplikuan te të gjithë dokumentet që nuk janë publikuar.')
 }
 async function addFiles(list:FileList|null){
  if(!supabase||!list?.length)return
  const selected=Array.from(list)
  const allowed=selected.filter(f=>['application/pdf','image/png','image/jpeg','image/webp'].includes(f.type)||/\.(pdf|png|jpe?g|webp)$/i.test(f.name))
  if(allowed.length!==selected.length)setMessage('Analiza Gemini mbështet PDF, PNG, JPG dhe WEBP. Skedarët Word/PowerPoint ngarkoji te publikimi standard.')
  if(!allowed.length)return
  const {data:{user},error:authError}=await supabase.auth.getUser()
  if(authError||!user){setMessage('Sesioni i administratorit ka skaduar. Hyr përsëri.');return}
  setBusy(true);setProgress({done:0,total:allowed.length})
  const newItems:Item[]=[]
  for(const file of allowed){
   if(file.size>20*1024*1024){newItems.push({id:crypto.randomUUID(),file,stagingPath:'',title:file.name,description:'',subjectId:'',branch:branchFilter,year:yearFilter,materialType:'lecture',destination:'material',resourceType:'assignment',confidence:0,reasoning:'',status:'error',error:'Skedari kalon kufirin 20 MB.'});setProgress(p=>({...p,done:p.done+1}));continue}
   const stagingPath='ai-staging/'+user.id+'/'+crypto.randomUUID()+'-'+safeName(file.name)
   try{
    await uploadStorageFile(supabase,'study-materials',stagingPath,file)
    const {data,error}=await supabase.functions.invoke('vectorbase-admin-document-ai',{body:{storagePath:stagingPath,fileName:file.name,mimeType:file.type||'application/pdf'}})
    if(error)throw new Error(error.message||'Funksioni AI nuk u përgjigj.')
    if(!data?.ok)throw new Error(data?.error||'Gemini nuk mundi ta analizojë skedarin.')
    const meta=data.metadata||{}
    const matched=subjects.find(s=>s.id===batchSubjectId)||subjects.find(s=>s.id===meta.subject_id&&s.branch===branchFilter&&s.study_year===yearFilter&&s.semester===semesterFilter)
    newItems.push({id:crypto.randomUUID(),file,stagingPath,title:meta.title||file.name.replace(/\.[^.]+$/,''),description:meta.description||'',subjectId:matched?.id||'',branch:branchFilter,year:yearFilter,materialType:batchMaterialType,destination:'material',resourceType:meta.resource_type||'assignment',confidence:Number(meta.confidence)||0,reasoning:meta.reasoning||'',status:'ready'})
   }catch(error:any){
    newItems.push({id:crypto.randomUUID(),file,stagingPath,title:file.name.replace(/\.[^.]+$/,''),description:'',subjectId:'',branch:branchFilter,year:yearFilter,materialType:'lecture',destination:'material',resourceType:'assignment',confidence:0,reasoning:'',status:'error',error:error?.message||'Gabim gjatë analizës AI.'})
   }
   setProgress(p=>({...p,done:p.done+1}))
  }
  setItems(rows=>[...rows,...newItems]);setBusy(false)
  setMessage(newItems.length+' dokumente u shtuan në radhën e kontrollit. Asnjë dokument nuk u publikua automatikisht.')
 }
 async function publish(item:Item){
  if(!supabase||!item.stagingPath||item.status==='publishing'||item.status==='published')return
  if(item.title.trim().length<2){patch(item.id,{status:'error',error:'Titulli duhet të ketë të paktën 2 karaktere.'});return}
  if(item.destination==='material'&&!subjects.some(s=>s.id===item.subjectId)){patch(item.id,{status:'error',error:'Zgjidh një lëndë ekzistuese.'});return}
  patch(item.id,{status:'publishing',error:undefined})
  const {data:{user}}=await supabase.auth.getUser()
  if(!user){patch(item.id,{status:'error',error:'Sesioni ka skaduar.'});return}
  const targetPath=item.destination==='material'
   ? (subjects.find(s=>s.id===item.subjectId)!.id+'/'+item.materialType+'/'+crypto.randomUUID()+'-'+safeName(item.file.name))
   : ('global-resources/'+item.year+'/'+item.resourceType+'/'+crypto.randomUUID()+'-'+safeName(item.file.name))
  // Storage /object/copy po kthen HTTP 400 në këtë projekt. Ngarkojmë File-in origjinal
  // drejtpërdrejt në rrugën përfundimtare dhe shmangim operacionin copy që po dështon.
  const {error:uploadError}=await supabase.storage.from('study-materials').upload(targetPath,item.file,{contentType:item.file.type||'application/octet-stream',cacheControl:'3600',upsert:false})
  if(uploadError){patch(item.id,{status:'error',error:'Skedari nuk u ngarkua në vendndodhjen përfundimtare: '+uploadError.message});return}
  const url=supabase.storage.from('study-materials').getPublicUrl(targetPath).data.publicUrl
  const common={title:item.title.trim(),description:item.description.trim()||null,file_url:url,storage_path:targetPath,original_file_name:item.file.name,academic_year:academicYear||null}
  const result=item.destination==='material'
   ? await supabase.from('study_materials').insert({...common,subject_id:item.subjectId,material_type:item.materialType,is_published:true,cover_config:{color1:'#172c50',color2:'#542d78',accent:'#66e6d2',shape:'cube',symbol:'∑',pattern:'grid'}})
   : await supabase.from('global_study_resources').insert({...common,resource_type:item.resourceType,study_year:item.year,branch:item.branch,subject_name:subjects.find(s=>s.id===item.subjectId)?.name||null,created_by:user.id,is_published:true})
  if(result.error){await supabase.storage.from('study-materials').remove([targetPath]);patch(item.id,{status:'error',error:'Nuk u ruajt në databazë: '+result.error.message});return}
  const {error:cleanupError}=await supabase.storage.from('study-materials').remove([item.stagingPath])
  patch(item.id,{status:'published',error:undefined})
  if(cleanupError)setMessage('Dokumenti u publikua, por kopja e përkohshme nuk u pastrua: '+cleanupError.message)
 }
 async function publishReady(){
  const ready=items.filter(x=>x.status==='ready'||(x.status==='error'&&!!x.stagingPath))
  if(!ready.length){setMessage('Nuk ka dokumente gati për publikim.');return}
  setBusy(true)
  for(const item of ready)await publish(item)
  setBusy(false);setMessage('Përfundoi procesi i publikimit. Kontrollo statusin e secilit dokument.')
 }
 async function removeItem(item:Item){
  if(supabase&&item.stagingPath&&item.status!=='published')await supabase.storage.from('study-materials').remove([item.stagingPath])
  setItems(rows=>rows.filter(x=>x.id!==item.id))
 }
 return <section className="admin-ai-manager">
  <div className="admin-ai-heading"><div><span className="section-kicker">VECTORBASE AI / DOCUMENT WORKFLOW</span><h2>AI Document Manager</h2><p>Ngarko dokumente në grup. Gemini sugjeron titullin, përshkrimin, lëndën dhe kategorinë. Ti kontrollon çdo dokument para publikimit.</p></div><span className="admin-ai-mark"><Sparkles size={21}/> GEMINI</span></div>
  <div className="admin-ai-safety"><CheckCircle2 size={18}/><span>Dokumentet e reja ruhen fillimisht në dosjen e përkohshme <b>ai-staging</b>. Materialet ekzistuese dhe regjistrimet nuk ndryshohen. Publikimi kërkon miratimin tënd.</span></div>
  <div className="admin-ai-upload">
   <label className="admin-ai-drop"><UploadCloud size={28}/><b>Zgjidh disa dokumente</b><span>PDF, PNG, JPG ose WEBP · maksimumi 20 MB për skedar</span><input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp" disabled={busy} onChange={e=>{void addFiles(e.target.files);e.currentTarget.value=''}}/></label>
   <div className="admin-ai-settings"><label>Viti akademik<input value={academicYear} onChange={e=>setAcademicYear(e.target.value)} placeholder="2026–2027"/></label><label>Dega<select value={branchFilter} onChange={e=>{setBranchFilter(e.target.value);setBatchSubjectId('')}}>{branches.map(b=><option key={b}>{b}</option>)}</select></label><label>Viti<select value={yearFilter} onChange={e=>{setYearFilter(Number(e.target.value));setBatchSubjectId('')}}>{[1,2,3,4,5,6].map(y=><option key={y} value={y}>Viti {y}</option>)}</select></label><label>Semestri<select value={semesterFilter} onChange={e=>{setSemesterFilter(Number(e.target.value));setBatchSubjectId('')}}><option value={1}>Semestri 1</option><option value={2}>Semestri 2</option></select></label><label>Lënda për të gjithë grupin<select value={batchSubjectId} onChange={e=>setBatchSubjectId(e.target.value)}><option value="">Zgjidh lëndën</option>{subjects.filter(s=>s.branch===branchFilter&&s.study_year===yearFilter&&s.semester===semesterFilter).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>Kategoria për të gjithë grupin<select value={batchMaterialType} onChange={e=>setBatchMaterialType(e.target.value as MaterialType)}>{Object.entries(materialLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></div>
   <div className="admin-ai-actions"><button type="button" className="admin-ai-secondary" disabled={busy} onClick={()=>void loadCatalog()}>Ngarko katalogun e lëndëve</button><button type="button" className="admin-ai-secondary" disabled={busy||!items.some(x=>x.status!=='published')} onClick={applyBatchSettings}>Apliko te gjithë dokumentet</button><span>{catalogLoaded?subjects.length+' lëndë aktive':'Lëndët lexohen nga Supabase'}</span></div>
  </div>
  {busy&&<div className="admin-ai-progress"><span>Po përpunohen… {progress.done}/{progress.total}</span><div><i style={{width:(progress.total?progress.done/progress.total*100:0)+'%'}}/></div></div>}
  {message&&<p className="admin-ai-message">{message}</p>}
  <div className="admin-ai-queue-head"><div><h3>Radha e dokumenteve</h3><span>{items.length} gjithsej · {items.filter(x=>x.status==='published').length} të publikuara</span></div><button type="button" disabled={busy||!items.some(x=>x.status==='ready'||(x.status==='error'&&!!x.stagingPath))} onClick={()=>void publishReady()}>Publiko dokumentet gati</button></div>
  {!items.length?<div className="admin-ai-empty"><WandSparkles size={26}/><b>Radha është bosh</b><span>Ngarko disa dokumente për të nisur analizën me Gemini.</span></div>:<div className="admin-ai-list">{items.map(item=><article className="admin-ai-item" key={item.id}>
   <div className="admin-ai-file"><FileText size={20}/><div><b>{item.file.name}</b><small>{(item.file.size/1024/1024).toFixed(2)} MB · {item.confidence?Math.round(item.confidence*100)+'% besueshmëri AI':'Kontroll manual'}</small></div><button type="button" aria-label="Hiq dokumentin" disabled={item.status==='publishing'} onClick={()=>void removeItem(item)}><Trash2 size={16}/></button></div>
   <div className="admin-ai-fields"><label>Titulli<input value={item.title} onChange={e=>patch(item.id,{title:e.target.value})}/></label><label>Përshkrimi<textarea rows={2} value={item.description} onChange={e=>patch(item.id,{description:e.target.value})}/></label><label>Publiko te<select value={item.destination} onChange={e=>patch(item.id,{destination:e.target.value as Destination})}><option value="material">Material akademik (lëndë)</option><option value="global">Detyrë / kurs / laborator / tezë ndër vite</option></select></label>
    {item.destination==='material'?<><label>Kategoria<select value={item.materialType} onChange={e=>patch(item.id,{materialType:e.target.value as MaterialType})}>{Object.entries(materialLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>Lënda<select value={item.subjectId} onChange={e=>patch(item.id,{subjectId:e.target.value})}><option value="">Zgjidh lëndën</option>{subjects.filter(s=>s.branch===item.branch&&s.study_year===item.year&&s.semester===semesterFilter).map(s=><option key={s.id} value={s.id}>{s.name} · Sem. {s.semester}</option>)}</select></label></>:<><label>Lloji<select value={item.resourceType} onChange={e=>patch(item.id,{resourceType:e.target.value as ResourceType})}>{Object.entries(resourceLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>Dega<select value={item.branch} onChange={e=>patch(item.id,{branch:e.target.value})}>{branches.map(b=><option key={b}>{b}</option>)}</select></label><label>Viti<select value={item.year} onChange={e=>patch(item.id,{year:Number(e.target.value)})}>{[1,2,3,4,5,6].map(y=><option key={y} value={y}>Viti {y}</option>)}</select></label><label>Lënda (opsionale)<select value={item.subjectId} onChange={e=>patch(item.id,{subjectId:e.target.value})}><option value="">Pa lëndë të lidhur</option>{subjects.filter(s=>s.branch===item.branch&&s.study_year===item.year&&s.semester===semesterFilter).map(s=><option key={s.id} value={s.id}>{s.name} · Sem. {s.semester}</option>)}</select></label></>}</div>
   {item.reasoning&&<small className="admin-ai-reason"><Sparkles size={13}/> {item.reasoning}</small>}
   <div className="admin-ai-item-foot"><span className={'admin-ai-status '+item.status}>{item.status==='published'?'U publikua':item.status==='publishing'?'Duke publikuar…':item.status==='error'?'Gabim':'Në pritje të miratimit'}</span>{item.error&&<span className="admin-ai-error"><AlertCircle size={14}/> {item.error}</span>}{item.status!=='published'&&<button type="button" disabled={item.status==='publishing'||busy} onClick={()=>void publish(item)}>Publiko këtë dokument</button>}</div>
  </article>)}</div>}
  <p className="admin-ai-note">Gemini analizon PDF dhe imazhe. Word dhe PowerPoint vazhdojnë të ngarkohen nga seksioni ekzistues i publikimit. Kontrollo gjithmonë sugjerimet e AI.</p>
 </section>
}
