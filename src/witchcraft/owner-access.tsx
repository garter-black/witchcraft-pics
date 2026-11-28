import {useEffect,useState} from 'react';
import {fetchIdentity} from '@/generation/identity';
type Media={key:string;owner:string;size:number;type:string;uploaded?:string};
type Job={owner:string;taskId:string;createdAt:number;prompt:string;model:string;status:string;resultKeys:Array<{key:string;kind:string}>};
export function OwnerAccess(){
 const [message,setMessage]=useState('Verifying owner Google sign-in…');
 const [media,setMedia]=useState<Media[]>([]);
 const [jobs,setJobs]=useState<Job[]>([]);
 const [cursor,setCursor]=useState<string|null>(null);
 const [fetching,setFetching]=useState(false);
 async function fetchMedia(next?:string){
  setFetching(true);
  try{
   const response=await fetch('/api/admin/media'+(next?'?cursor='+encodeURIComponent(next):''),{credentials:'same-origin'});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||'Media library unavailable.');
   setMedia(items=>next?[...items,...(result.items||[])]:result.items||[]);
   setCursor(result.cursor||null);
  }catch(e){setMessage(e instanceof Error?e.message:String(e));}
  finally{setFetching(false);}
 }
 useEffect(()=>{
  let active=true;
  void (async()=>{
   const identity=await fetchIdentity();
   if(!active)return;
   if(identity.status!=='authenticated'){setMessage('Sign in with Google to access the owner library.');return;}
   const [review]=await Promise.all([
    fetch('/api/kie/admin',{credentials:'same-origin'}).then(r=>r.json().then(data=>({ok:r.ok,data}))).catch(()=>({ok:false,data:{error:'Kie.ai review is unavailable.'}}))
   ]);
   if(!active)return;
   if(!review.ok){setMessage(review.data.error||'This Google account is not authorized to review stored media.');return;}
   setJobs(review.data.items||[]);setMessage('Owner Google account verified · read-only media review');
   await fetchMedia();
  })();
  return()=>{active=false};
 },[]);
 return <main className="wc-owner" aria-label="Owner media review"><a href="/">← BACK TO WITCHCRAFT</a>
  <div className="wc-owner-panel" style={{maxWidth:1120}}>
   <span className="wc-owner-eyebrow">WITCHCRAFT · OWNER</span>
   <h1>Stored creations</h1><p role="status">{message}</p>
   <p>Read-only administrator view of files stored on Witchcraft servers, including customer uploads and generated images/videos. Other Google users cannot view each other's libraries.</p>
   {jobs.length>0&&<section><h2>Recent Kie.ai creations</h2>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:12}}>
     {jobs.slice(0,50).map(job=><article key={job.taskId} style={{border:'1px solid #444',padding:12,borderRadius:8}}>
      <div>{job.resultKeys?.[0]?.key&&job.resultKeys?.[0]?.kind==='image'
       ?<img loading="lazy" style={{width:'100%',borderRadius:6}} src={'/api/admin/media/file?key='+encodeURIComponent(job.resultKeys[0].key)} alt="Stored customer creation"/>
       :<span>{job.resultKeys?.[0]?.kind==='video'?'Video file':job.status}</span>}</div>
      <p>{job.prompt}</p><small>{job.model} · {new Date(job.createdAt).toLocaleString()} · {job.owner}</small>
     </article>)}
    </div>
   </section>}
   {media.length>0&&<section><h2>Files in private server storage</h2>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:12}}>
     {media.map(obj=><article key={obj.key} style={{border:'1px solid #444',padding:8,borderRadius:8,wordBreak:'break-all'}}>
      {/\.(png|jpg|jpeg|webp)$/.test(obj.key)?
       <img loading="lazy" style={{width:'100%',borderRadius:6}} alt="Uploaded or generated media" src={'/api/admin/media/file?key='+encodeURIComponent(obj.key)}/>:
       <a href={'/api/admin/media/file?key='+encodeURIComponent(obj.key)} target="_blank" rel="noreferrer">Open video</a>}
      <small>{obj.owner} · {Math.round(obj.size/1024)} KB</small>
     </article>)}
    </div>
    {cursor&&<button disabled={fetching} onClick={()=>void fetchMedia(cursor)}>Load more stored media</button>}
   </section>}
   <p><a href="/providers">Provider connections</a></p>
  </div>
 </main>;
}
