import type {GenerationPlane} from './catalog/types';
import type {Provider} from './catalog/types';
import type {StatusResult,QueuedGeneration} from './platform';
import {useActive} from './stores/active';
import {catalogIdForProviderModel, resolveRoute} from './catalog/routes';
import {kieKling} from './catalog/kie';
import {KIE_VIDEO_MODELS} from './catalog/kie-video';
import {MissingCredentialsError} from './credentials';
import {notifyCredentialChange} from './credential-events';
import {wipeClientState, completeScopeRemoval, resetPersistentStores, type WipeResult} from './credential-scope';
import {runExclusive} from './storage-boundary';
import {BackendShapeError} from './errors';
type ApiBody={error?:string};
async function call<T>(action:string,data:unknown={},method='POST'):Promise<T>{
const response=await fetch('/api/'+action,{method,credentials:'same-origin',headers:method==='GET'?{}:{'Content-Type':'application/json'},...(method==='GET'?{}:{body:JSON.stringify(data)})});
/* READ THE BODY AS TEXT FIRST, THEN DECIDE. The studio is served as a single-page
   app, so an unhandled path, an expired sign-in or an edge interstitial answers
   with an HTML DOCUMENT, not our JSON. Calling response.json() on that raised a
   bare SyntaxError, which the UI then reported as "the studio renderer is
   owner-restricted" - a permissions problem that did not exist, concealing the
   real subject (a redirect). Naming the shape and the status sends the next
   reader to the right subsystem instead. */
const raw=await response.text();
let value:ApiBody;
try{value=(raw.trim()?(JSON.parse(raw)??{}):{}) as ApiBody;}
catch{
  const shape=raw.trim().startsWith('<')?'an HTML page':raw.trim().length===0?'an empty body':'an unreadable body';
  throw new BackendShapeError(
    `The studio backend answered with ${shape} instead of data (HTTP ${response.status}${response.redirected?`, redirected to ${response.url}`:''}). That is a routing or sign-in response, not a permission decision.`,
    response.status,
    response.redirected?response.url:null,
  );
}
if(response.status===401)throw new MissingCredentialsError();
if(!response.ok)throw new Error(value.error||'The studio could not complete this request.');return value as unknown as T;}

/* ---------- the credential mutation boundary ----------

   Every call that changes which credential scope the browser is on runs through
   here AFTER its API call succeeds. A credential change is a storage-scope
   boundary, and that boundary has three jobs, in order:

   1. bump the scope epoch, stop the previous scope's polls, and drop the
      sensitive localStorage keys (synchronous);
   2. AWAIT removal of the previous scope's browser history record (the reliable
      guarantee — a whole-database delete can be blocked by another tab and must
      not be reported as success), then reset the in-memory sensitive stores;
   3. tell every mounted surface through one explicit event, so a mutation from
      ANY caller — the visitor key modal, the private /owner page, or a
      programmatic call — clears mounted history instead of only the caller that
      remembered to.

   The boundary does NOT swallow a failed cleanup: if the record could not be
   confirmed removed, the mutation rejects so the caller reports it rather than
   claiming a clean switch.

   ORDERING (the direct-action fix): the SYNCHRONOUS scope invalidation runs
   FIRST, outside the queue — the epoch bumps, `stopWatching()` fires and the
   sensitive localStorage keys drop IMMEDIATELY, so every async callback already
   in flight (a poll that would settle, a history load in progress) is
   invalidated the instant the boundary is reached, not after earlier writes
   drain. Only then is the AWAITED storage removal (the history-record delete)
   queued through the SAME `runExclusive` chain that serializes history saves,
   so a save still in flight lands BEFORE the removal and a late old save cannot
   recreate a readable row. The synchronous half never queues, so there is no
   nested-queue deadlock. */
async function afterCredentialMutation(provider:Provider):Promise<WipeResult>{
  // 1. SYNCHRONOUS, immediate: bump the scope epoch, stop the previous scope's
  //    polls, and drop the sensitive localStorage keys. This runs BEFORE any
  //    await, so an older callback is already stale the moment this is called.
  const scope = wipeClientState();
  // 2. Reset the sensitive in-memory surfaces NOW, during the wait, so a mounted
  //    gallery cannot keep showing the old scope's media/prompt while the
  //    awaited removal is queued.
  await resetPersistentStores();
  // 3. AWAITED, ordered: the reliable history-record removal, queued behind any
  //    in-flight save so the removal genuinely follows it.
  const result = await runExclusive(() => completeScopeRemoval(scope));
  notifyCredentialChange(provider);
  if (result.error || !result.recordRemoved) {
    throw new Error(
      result.error
        ? `The stored run log could not be fully cleared (${result.error}).`
        : 'The stored run log could not be fully cleared.',
    );
  }
  return result;
}

/** Save or replace a provider key. On success the previous scope is wiped and
    the caller is told through the credential-change event before this resolves. */
export async function savePlatformCredentials(data:unknown,provider:Provider='higgsfield'){
  await call('credentials?provider='+provider,data);
  await afterCredentialMutation(provider);
}
/** Clear a provider key. The wipe runs even though the key is gone — the point
    is that the previous session's runs and references stop being readable. */
export async function clearPlatformCredentials(provider:Provider='higgsfield'){
  await call('credentials?provider='+provider,{},'DELETE');
  await afterCredentialMutation(provider);
}
export async function hasPlatformCredentials(provider:Provider='higgsfield'){
 if(provider==='kie'){
  const r=await fetch('/api/kie/session',{credentials:'same-origin'});
  if(!r.ok)return false;
  const value=await r.json() as {enabled?:boolean};return value.enabled===true;
 }
 return (await call<{configured:boolean}>('credentials?provider='+provider,{},'GET')).configured;
}
export async function submitGeneration(plane:GenerationPlane){
 /* The chosen route decides which provider adapter receives this. MuAPI is
    asked first because a MuAPI-routed model keeps its Kie catalogue id, so a
    prefix check alone would send it to the wrong provider. */
 const chosenRoute=resolveRoute(plane.model,useActive.getState().routes[plane.model]);
 if(chosenRoute?.key==='muapi'){
  const settings=plane.settings;
  const stills=[...(plane.media.start||[]),...(plane.media.end||[])];
  const source=plane.media.video?.[0];
  const response=await fetch('/api/muapi/generate',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({
   model:plane.model,prompt:plane.prompt.text,aspect_ratio:settings.aspectRatio,resolution:settings.resolution,
   duration:settings.duration,
   ...(stills[0]?{first_frame_url:stills[0].url}:{}),
   ...(source?{video_url:source.url}:{}),
  })});
  const result=await response.json() as {requestId?:string;error?:string};
  if(!response.ok||!result.requestId)throw new Error(result.error||'MuAPI did not accept the request.');
  return {requestId:result.requestId,status:'queued',statusUrl:'',cancelUrl:''};
 }
 if(plane.model.startsWith('kie-')){
  const settings=plane.settings;
 const images=[...(plane.media.reference||[]),...(plane.media.start||[]),...(plane.media.end||[]),...(plane.media.video||[])].map(x=>x.url);
  /* `model` is the catalog id, and the worker resolves the provider route from
     it. Without it every video request resolved to kling-3.0/video, so choosing
     Wan or Seedance would have submitted - and billed - Kling instead. */
 const videModels=new Set([kieKling.id,...KIE_VIDEO_MODELS.map(m=>m.id)]);
  /* The chosen provider route travels with the request. A model sold by more
     than one provider is not the same call twice, and the server must refuse a
     route it cannot honour rather than silently using another. */
  const route=resolveRoute(plane.model,useActive.getState().routes[plane.model]);
  const mode=videModels.has(plane.model)?'video':images.length?'edit':'image';
  const response=await fetch('/api/kie/generate',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({
   mode,model:plane.model,route_key:route?.key,prompt:plane.prompt.text,image_urls:images,aspect_ratio:settings.aspectRatio,size:settings.size,output_format:settings.outputFormat,
   resolution:settings.resolution,duration:settings.duration,video_quality:settings.quality,sound:settings.sound===true,generate_audio:settings.sound===true,
   video_mode:settings.mode,
  })});
  const result=await response.json() as {taskId?:string;error?:string};
  if(!response.ok||!result.taskId)throw new Error(result.error||'Kie.ai did not accept the request.');
  return {requestId:'kie:'+result.taskId,status:'queued',statusUrl:'',cancelUrl:''};
 }
 return call<QueuedGeneration>('generate',plane);
}
export async function getGenerationStatuses(data:unknown):Promise<StatusResult[]>{
 const ids=(data as {requestIds:string[]}).requestIds;
 const kie=ids.filter(id=>id.startsWith('kie:'));
 const muapi=ids.filter(id=>id.startsWith('muapi:'));
 const rest=ids.filter(id=>!id.startsWith('kie:')&&!id.startsWith('muapi:'));
 const results:StatusResult[]=rest.length?await call<StatusResult[]>('status',{requestIds:rest}):[];
 for(const id of muapi){
  try{
   const resp=await fetch('/api/muapi/status?requestId='+encodeURIComponent(id),{credentials:'same-origin'});
   const body=await resp.json() as {requestId?:string;status?:string;images?:Array<{url:string}>;video?:{url:string};error?:string};
   if(!resp.ok)throw new Error(body.error||'MuAPI status failed.');
   results.push({requestId:id,status:{requestId:id,status:body.status||'pending',...(body.images?{images:body.images}:{}),...(body.video?{video:body.video}:{}),...(body.error?{error:body.error}:{})}});
  }catch(e){results.push({requestId:id,error:e instanceof Error?e.message:'MuAPI status failed.'});}
 }
 for(const id of kie){
  try{
   const taskId=id.slice(4);
   const resp=await fetch('/api/kie/status?taskId='+encodeURIComponent(taskId),{credentials:'same-origin'});
   const body=await resp.json() as {status?:string;images?:Array<{url:string}>;video?:{url:string};error?:string};
   if(!resp.ok)throw new Error(body.error||'Kie.ai status failed.');
   results.push({requestId:id,status:{requestId:id,status:body.status||'pending',...(body.images?{images:body.images}:{}),...(body.video?{video:body.video}:{}),...(body.error?{error:body.error}:{})}});
  }catch(e){results.push({requestId:id,error:e instanceof Error?e.message:'Kie.ai status failed.'});}
 }
 return results;
}

/* ---------- local studio renderer ---------- */

/** The owner connects their own studio, not a paid provider account. The key is
    a generated owner access key; it is never an id:secret and it spends no
    provider balance.

    This is ALSO a credential-scope change: switching or reconnecting the owner
    from /owner must clear the previous browser scope, exactly like a key replace
    in the visitor modal. It routes through the same boundary. */
export async function connectStudioOwner(ownerKey:string){
  await call('credentials?provider=local',{ownerKey});
  await afterCredentialMutation('local');
}

/** Who the worker thinks is signed in, including the owner flag.

    The legacy-history import is gated on this: only the owner account may adopt
    rows that predate accounts, so a second Google login on the same browser can
    never inherit them. */
export async function fetchKieSession():Promise<{admin:boolean;enabled:boolean}>{
 try{
  const response=await fetch('/api/kie/session',{credentials:'same-origin'});
  if(!response.ok)return {admin:false,enabled:false};
  const body=await response.json() as {admin?:boolean;enabled?:boolean};
  return {admin:body.admin===true,enabled:body.enabled===true};
 }catch{return {admin:false,enabled:false}}
}

export type KieHistoryItem={taskId:string;mode:'image'|'edit'|'video';model:string;prompt:string;status:string;createdAt:number;results:Array<{kind:'image'|'video';url:string}>};

/** The signed-in account's own finished runs, read from the worker.

    The gallery used to exist only in this browser: close the tab, or sign in
    under a different scope, and every render vanished from view even though the
    owner page could still see it. This is the read that puts them back. */
export async function fetchKieHistory():Promise<KieHistoryItem[]>{
 try{
  const response=await fetch('/api/kie/history',{credentials:'same-origin'});
  if(!response.ok)return [];
  const body=await response.json() as {items?:KieHistoryItem[]};
  const items=Array.isArray(body.items)?body.items:[];
  /* Translate the provider id back to our catalogue id at the boundary, so no
     caller has to know the difference. */
  return items.map((item)=>({...item,model:catalogIdForProviderModel(item.model)??item.model}));
 }catch{return []}
}

export type KieBalance={credits:number|null;error?:string};

/** The signed-in account's own Kie.ai credit balance.

    Kie bills in credits, and the picker shows the price beside the balance, so
    the number has to come from Kie rather than from the rate table. A refusal
    (no key connected, or an expired one) is returned as a null balance with its
    reason: the picker must be able to say "unknown" instead of showing zero. */
export async function fetchKieBalance():Promise<KieBalance>{
 try{
  const response=await fetch('/api/kie/credits',{credentials:'same-origin'});
  const body=await response.json() as {credits?:number;error?:string};
  if(!response.ok||typeof body.credits!=='number'){
   return {credits:null,error:body.error||'Balance unavailable.'};
  }
  return {credits:body.credits};
 }catch{
  return {credits:null,error:'Balance unavailable.'};
 }
}

export type RendererState={configured:boolean;connected:boolean;renderer:{online:boolean;ageMs:number;detail?:Record<string,unknown>}};

export async function fetchRendererState():Promise<RendererState>{
  const response=await fetch('/api/local-state',{credentials:'same-origin'});
  if(!response.ok)throw new Error('The studio renderer state could not be read.');
  return await response.json() as RendererState;
}

export type PlanReply={ok:boolean;route:string;reason?:string;held?:Record<string,string>;plan?:{prompt:string;negative:string;shots:Array<{order:number;description:string;motion:string}>}};

/** Prompt and shot planning. Owner-only: the planner spends the owner's own
    route allowance, so an anonymous caller is refused by the server. It is a
    text planner and never renders media. */
export async function requestPlan(data:{prompt:string;surface:'image'|'video';seconds?:number}):Promise<PlanReply>{
  return call<PlanReply>('plan',data);
}
