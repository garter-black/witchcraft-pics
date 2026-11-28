/* Sogni.ai adapter — owner-only.
   POST /api/sogni/generate   -> submit a Dark Beast Krea 2 v3 text-to-image run
   GET  /api/sogni/status?taskId=<id> -> poll until finished, mirror result into R2
   Requires SOGNI_API_KEY (provider key) + verified owner principal. */
import {requirePrincipal} from './privacy';

const BASE='https://api.sogni.ai/v1';
const taskRe=/^[A-Za-z0-9_-]{8,}$/;

type SogniEnv={SOGNI_API_KEY?:string;MEDIA:any;API_LIMITER?:{limit:(x:{key:string})=>Promise<{success:boolean}>};OWNER_GOOGLE_EMAILS?:string};

function j(body:any,status=200):Response{
 return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff'}});
}
function safe(e:any):string{return e instanceof Error?e.message:String(e);}

/* Require a verified Cloudflare Access principal whose email is an owner. */
async function requireOwner(request:Request,env:SogniEnv):Promise<{ok:true;owner:string;email:string}|{ok:false;response:Response}>{
 const auth=(await requirePrincipal(request,env));
 if(!auth.ok)return {ok:false,response:auth.response};
 const email=String(auth.principal.email||'').trim().toLowerCase();
 if(!email)return {ok:false,response:j({error:'Identity has no email.'},401)};
 const allowed=(env.OWNER_GOOGLE_EMAILS||'hecate@witch.codes').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
 if(!allowed.includes(email))return {ok:false,response:j({error:'Owner-only surface.'},403)};
 const owner='p_'+String(auth.principal.sub||'').toLowerCase();
 return {ok:true,owner,email};
}

/* Mirror a provider result URL into our R2 bucket and return the key. */
async function mirrorResult(url:string,env:SogniEnv,owner:string,origin:string):Promise<string>{
 try{
  const u=new URL(url);
  if(u.protocol!=='https:'||u.port||u.username||u.password)throw new Error('Result host not verified.');
  const h=u.hostname.toLowerCase();
  if(!['media.sogni.ai','sogni.ai'].some(s=>h===s||h.endsWith('.'+s)))throw new Error('The provider result host is not yet verified.');
 }catch(e){throw new Error('Invalid result URL.');}
 const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(60000)});
 if(response.status>=300&&response.status<400)throw new Error('The provider redirected the media request.');
 if(!response.ok)throw new Error('The provider file could not be retrieved.');
 const length=Number(response.headers.get('content-length')||0);
 if(length>20000000)throw new Error('The result exceeds the secure storage limit.');
 if(!response.body)throw new Error('The provider returned no media.');
 const reader=response.body.getReader();const parts:Uint8Array[]=[];let count=0;
 while(true){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>20000000){await reader.cancel();throw new Error('The result exceeds the secure storage limit.');}parts.push(value);}
 if(!count)throw new Error('The provider returned an empty media file.');
 const bytes=new Uint8Array(count);let off=0;for(const part of parts){bytes.set(part,off);off+=part.byteLength;}
 const key=owner+'/sogni/'+crypto.randomUUID()+'.jpg';
 await env.MEDIA.put(key,bytes,{httpMetadata:{contentType:'image/jpeg'},customMetadata:{owner,source:'sogni-result',createdAt:new Date().toISOString()}});
 return origin+'/media/'+key;
}

/* Submit a Dark Beast Krea 2 v3 generation to Sogni. */
async function submitGenerate(body:any,env:SogniEnv,owner:string):Promise<any>{
 const prompt=typeof body.prompt==='string'?body.prompt.trim():'';
 if(!prompt||prompt.length>5000)throw new Error('Enter a prompt (maximum 5,000 characters).');
 const width=Math.round(Number(body.width)||1024);const height=Math.round(Number(body.height)||1024);
 if(width<256||width>2048||height<256||height>2048)throw new Error('Resolution must be between 256 and 2048 pixels.');
 const steps=Math.round(Number(body.steps)||12);if(steps<1||steps>50)throw new Error('Steps must be between 1 and 50.');
 const key=env.SOGNI_API_KEY;if(!key)throw new Error('Connect a Sogni key in provider settings.');
 const response=await fetch(BASE+'/creative-agent/workflows',{
  method:'POST',
  headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
  body:JSON.stringify({model:'dark_beast_krea2_fp8',prompt,width,height,steps}),
  signal:AbortSignal.timeout(30000),
 });
 let result:any;try{result=await response.json();}catch{throw new Error('Sogni did not return JSON.');}
 if(!response.ok)throw new Error('Sogni submit failed ('+response.status+').');
 const taskId=String(result?.taskId||result?.id||'');
 if(!taskId||!taskRe.test(taskId))throw new Error('Sogni did not return a valid task ID.');
 const row:{taskId:string;owner:string;createdAt:number;model:string;prompt:string;status:string;results?:Array<{key:string;kind:string}>;error?:string}={taskId,owner,createdAt:Date.now(),model:'sogni-dark-beast-krea2-v3',prompt:prompt.slice(0,5000),status:'running'};
 await env.MEDIA.put('sogni/jobs/'+owner+'/'+taskId,JSON.stringify(row),{httpMetadata:{contentType:'application/json'},customMetadata:{owner}});
 return {taskId,status:'running'};
}

/* Poll Sogni for a task result, mirror into R2 when complete. */
async function statusCheck(taskId:string,env:SogniEnv,owner:string,origin:string):Promise<any>{
 if(!taskRe.test(taskId))return j({error:'Invalid task ID.'},400);
 const obj=await env.MEDIA.get('sogni/jobs/'+owner+'/'+taskId);
 if(!obj)return j({error:'Task not found for this account.'},404);
 const row:any=await obj.json() as any;
 if(row.owner!==owner||row.taskId!==taskId)return j({error:'Task not found.'},404);
 if(row.status==='completed'||row.status==='failed'){
  return j({taskId,status:row.status,...(row.results?{images:row.results.filter((x:any)=>x.kind==='image').map((x:any)=>({url:x.key}))}:{}),...(row.error?{error:row.error}:{})});
 }
 const key=env.SOGNI_API_KEY;if(!key)return j({error:'Sogni key not configured.'},503);
 const response=await fetch(BASE+'/creative-agent/workflows/'+encodeURIComponent(taskId),{
  headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(30000),
 });
 let data:any;try{data=await response.json();}catch{throw new Error('Sogni did not return JSON on status.');}
 if(!response.ok)throw new Error('Sogni status failed ('+response.status+').');
 const state=String(data?.status||data?.state||'running');
 if(state==='failed'||state==='error'){row.status='failed';row.error=safe(data?.error||data?.message||'Sogni could not generate this image.');}
 else if(state==='completed'||state==='success'){
  const urls:any[]=data?.resultUrls||data?.urls||data?.images||[];
  if(!Array.isArray(urls)||!urls.length){row.status='failed';row.error='The provider returned no media.';}
  else{
   try{
    const results:Array<{key:string;kind:string}>=[];
    for(const output of urls.slice(0,4)){if(typeof output!=='string')continue;results.push({key:await mirrorResult(output,env,owner,origin),kind:'image'});}
    if(!results.length)throw new Error('The provider returned no valid media.');
    row.results=results;row.status='completed';
   }catch(e){row.status='failed';row.error=safe(e instanceof Error?e.message:e);}
  }
 }
 if(row.status==='completed'||row.status==='failed')await env.MEDIA.put('sogni/jobs/'+owner+'/'+taskId,JSON.stringify(row),{httpMetadata:{contentType:'application/json'},customMetadata:{owner}});
 return j({taskId,status:row.status,...(row.results?{images:row.results.filter((x:any)=>x.kind==='image').map((x:any)=>({url:x.key}))}:{}),...(row.error?{error:row.error}:{})});
}

/* Export the handler. perUserKey is the caller's SOGNI_API_KEY. */
export async function handleSogni(request:Request,env:SogniEnv,perUserKey:string|null):Promise<Response>{
 const url=new URL(request.url),action=url.pathname.slice('/api/sogni/'.length);
 const auth=await requireOwner(request,env);if(!auth.ok)return auth.response;
 const owner=auth.owner;
 if(env.API_LIMITER&&!(await env.API_LIMITER.limit({key:owner})).success)return j({error:'Please wait before your next request.'},429);
 try{
  if(action==='generate'&&request.method==='POST'){return j(await submitGenerate(await readJSON(request),env,owner));}
  if(action==='status'&&request.method==='GET'){return statusCheck(url.searchParams.get('taskId')||'',env,owner,url.origin);}
  return j({error:'Unknown endpoint.'},404);
 }catch(e){return j({error:safe(e instanceof Error?e.message:e)},502);}
}

async function readJSON(request:Request,max=30000):Promise<any>{const raw=await request.text();if(raw.length>max)throw new Error('Request exceeds the supported size.');try{return JSON.parse(raw||'{}');}catch{throw new Error('Invalid JSON.');}}
