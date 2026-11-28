/* Additive Kie.ai: signed-in account ownership, private R2 results, no new login. */
import {requirePrincipal,segmentFor,jsonNoStore} from './privacy';

type Stored={taskId:string;owner:string;createdAt:number;model:string;mode:'image'|'edit'|'video';prompt:string;status:string;results?:Array<{key:string;kind:'image'|'video'}>;error?:string};
type KieEnv={
  TEAM_DOMAIN?:string;ACCESS_AUD?:string;OWNER_GOOGLE_EMAILS?:string;
  MEDIA:{get:(key:string)=>Promise<any>;put:(key:string,value:any,opts?:any)=>Promise<any>;list:(opts:any)=>Promise<any>};
  API_LIMITER?:{limit:(params:{key:string})=>Promise<{success:boolean}>};
};
const BASE='https://api.kie.ai/api/v1/jobs/';
const UPLOAD='https://kieai.redpandaai.co/api/file-stream-upload';
const MAX_UPLOAD=20*1024*1024, MAX_RESULT=48*1024*1024;
const taskRe=/^[A-Za-z0-9_-]{6,160}$/;
const mediaRe=/^p_[0-9a-f]{32}\/[0-9a-f-]{36}\.(png|jpe?g|webp|mp4|webm)$/;
const taskKey=(subject:string,id:string)=>'kie/jobs/'+subject+'/'+id+'.json';
const uploadKey=(subject:string,id:string)=>'kie/uploads/'+subject+'/'+id+'.json';
const safe=(v:unknown)=>String(v||'Request failed').replace(/https?:\/\/[^\s"'<>]+/gi,'[URL]').slice(0,200);
const j=(v:unknown,status=200)=>jsonNoStore(v,status);
/** The reviewed Kie.ai routes this studio may submit to.
    Kie models deliberately have NO `toPlatform` path: they submit through
    `/api/kie/*` and this adapter, not the hosted platform map. This table is the
    single place a `kie` catalog model is bound to a real provider model, so a
    new kie model cannot be added to the picker with no route behind it. */
export const KIE_ROUTES:Record<string,{mode:'image'|'edit'|'video';providerModel:string}> = {
 'kie-seedream-5-flash':{mode:'image',providerModel:'seedream/5-flash-text-to-image'},
 'kie-kling-3':{mode:'video',providerModel:'kling-3.0/video'},
 /* The four requested video routes. Provider model ids are the ones the Kie
    docs publish, not names invented here. Every one of them submits with
    nsfw_checker:false - see videoPayload() below. */
 'kie-wan-3-prime':{mode:'video',providerModel:'wan/3-0-video-prime'},
 'kie-wan-3':{mode:'video',providerModel:'wan/3-0-video'},
 'kie-wan-2-2':{mode:'video',providerModel:'wan/2-2-a14b-text-to-video-turbo'},
 'kie-seedance-2-mini':{mode:'video',providerModel:'bytedance/seedance-2-mini'},
 'kie-wan-2-6-flash-i2v':{mode:'video',providerModel:'wan/2-6-flash-image-to-video'},
 'kie-wan-2-6-flash-v2v':{mode:'video',providerModel:'wan/2-6-flash-video-to-video'},
};

/* What each video route accepts, as documented. Kept as data so a wrong guess
   is one line to fix rather than a branch buried in the validator.
   UNVERIFIED BY A LIVE CALL: the resolver does not normalise case, so a
   provider that wants "720P" will reject "720p" loudly (a 4xx, no charge)
   rather than silently rendering the wrong size. */
/* Every field name here is the provider's own, read from its published schema.
   None of these families has an `image_urls` field - sending one is what the
   provider answered with "unsupported field: image_urls".

   They also treat FRAME MODE and REFERENCE MODE as mutually exclusive: a
   first/last frame may not be combined with any reference_* field, so the
   builder below picks one mode rather than merging both. */
type VideoFields={firstFrame?:string;lastFrame?:string;referenceImages?:string;referenceVideos?:string};
const VIDEO_SPECS:Record<string,{resolutions:string[];durations:number[];fields:VideoFields;maxVideos?:number;noAspectRatio?:boolean;stringDuration?:boolean}> = {
 'kling-3.0/video':{resolutions:['720p','1080p'],durations:[5,10,15],fields:{}},
 'wan/3-0-video-prime':{resolutions:['480P','720P','1080P'],durations:[5,10],
  fields:{firstFrame:'first_frame_url',lastFrame:'last_frame_url',referenceImages:'reference_image_urls',referenceVideos:'reference_video_urls'}},
 'wan/3-0-video':{resolutions:['480P','720P','1080P'],durations:[5,10,15],
  fields:{firstFrame:'first_frame_url',lastFrame:'last_frame_url',referenceImages:'reference_image_urls',referenceVideos:'reference_video_urls'}},
 'wan/2-2-a14b-text-to-video-turbo':{resolutions:['480P','720P'],durations:[5,10],
  fields:{firstFrame:'first_frame_url',lastFrame:'last_frame_url',referenceImages:'reference_image_urls'}},
 /* Seedance is the only family here that documents a video reference, and it
    documents the reference mode explicitly (images, videos, audio). */
 'wan/2-6-flash-image-to-video':{resolutions:['720p','1080p'],durations:[5,10,15],noAspectRatio:true,stringDuration:true,
  fields:{referenceImages:'image_urls'}},
 /* Kie's wan/2-6-flash-video-to-video schema takes 1-3 source videos in
    video_urls, string duration ('5' | '10'), lowercase 720p/1080p, and has no
    aspect_ratio or image_urls field. */
 'wan/2-6-flash-video-to-video':{resolutions:['720p','1080p'],durations:[5,10],noAspectRatio:true,stringDuration:true,
  fields:{referenceVideos:'video_urls'},maxVideos:3},
 'bytedance/seedance-2-mini':{resolutions:['480p','720p'],durations:[5,10,15],
  fields:{firstFrame:'first_frame_url',lastFrame:'last_frame_url',referenceImages:'reference_image_urls',referenceVideos:'reference_video_urls'}},
};
function imageType(bytes:Uint8Array,type:string){
 if(type==='image/png')return bytes.length>8&&[137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x);
 if(type==='image/jpeg')return bytes.length>3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(type==='image/webp')return bytes.length>12&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
 return false;
}
function kindFromBytes(bytes:Uint8Array,video:boolean){
 if(!video){
  if(imageType(bytes,'image/png'))return ['png','image/png'] as const;
  if(imageType(bytes,'image/jpeg'))return ['jpg','image/jpeg'] as const;
  if(imageType(bytes,'image/webp'))return ['webp','image/webp'] as const;
 }else if(bytes.length>12&&String.fromCharCode(...bytes.slice(4,8))==='ftyp')return ['mp4','video/mp4'] as const;
 throw new Error('The provider returned an unsupported media file.');
}
async function provider(response:Response,context:string):Promise<any>{
 let body:any;try{body=await response.json();}catch{throw new Error(context+': invalid response');}
 if(!response.ok||body?.code!==200||body?.success===false)throw new Error(context+': '+safe(body?.msg||body?.message||response.status));
 return body?.data;
}
async function readJSON(request:Request,max=30000):Promise<any>{
 const raw=await request.text();
 if(raw.length>max)throw new Error('Request exceeds the supported size.');
 try{return JSON.parse(raw||'{}');}catch{throw new Error('Invalid JSON.');}
}
/* A source video is an input in its own right (video-to-video, extend, video
   edit), so it is checked by its container bytes before anything is stored or
   forwarded. An extension is not evidence. */
function videoType(bytes:Uint8Array,type:string){
 if(type==='video/mp4')return bytes.length>12&&String.fromCharCode(...bytes.slice(4,8))==='ftyp';
 if(type==='video/webm')return bytes.length>4&&bytes[0]===0x1a&&bytes[1]===0x45&&bytes[2]===0xdf&&bytes[3]===0xa3;
 return false;
}
function ownedInput(url:string,origin:string,subject:string){
 try{
  const u=new URL(url);
  if(u.origin!==origin)return null;
  const m=u.pathname.match(/^\/media\/(p_[0-9a-f]{32}\/([0-9a-f-]{36})\.(png|jpe?g|webp|mp4|webm))$/);
  if(m&&m[1].startsWith(subject+'/'))return {id:m[2],ext:m[3]};
 }catch{}
 return null;
}
async function prepareTask(v:any,env:KieEnv,origin:string,subject:string,key:string|null=null){
 const requestedModel=typeof v?.model==='string'?v.model.trim():'';
 const mappedRoute=requestedModel?KIE_ROUTES[requestedModel]:undefined;
 const mode=mappedRoute?.mode==='video'?'video':v?.mode;
 if(!['edit','image','video'].includes(mode))throw new Error('Choose an image or video model.');
 const prompt=typeof v.prompt==='string'?v.prompt.trim():'';
 if(!prompt||prompt.length>5000)throw new Error('Enter a prompt (maximum 5,000 characters).');
 const inputs=v.image_urls??[];
 if(!Array.isArray(inputs)||inputs.length>10||inputs.some(x=>typeof x!=='string'))throw new Error('Invalid image references.');
 if(mode==='edit'&&!inputs.length)throw new Error('Upload an image to edit it.');
 /* The old blanket cap of two inputs predates models that document more: Wan
    2.6 Flash v2v takes two source videos AND a reference image. The per-model
    spec below is what actually bounds this now. */
 if(mode==='video'&&inputs.length>4)throw new Error('Video accepts at most four inputs.');
 const images:string[]=[],videos:string[]=[];
 for(const url of inputs){
  const owned=ownedInput(url,origin,subject);
  if(!owned)throw new Error('Upload this file in your current Google account first.');
  const id=owned.id;
  let providerUrl:string|undefined, kind='image';
  const meta=await env.MEDIA.get(uploadKey(subject,id));
  if(meta){
   const value=await meta.json();
   if(value?.owner!==subject)throw new Error('Invalid reference ownership.');
   if(typeof value?.providerUrl==='string')providerUrl=value.providerUrl;
   if(value?.kind==='video')kind='video';
  }
  if(!providerUrl){
   /* No route record. That is not a failed upload: the file may have landed
      through the studio's own blob endpoint, which writes the object but not a
      Kie upload record. The object itself is the evidence - if it exists under
      this account, the provider can fetch it from our /media/ URL. Refusing
      here is what surfaced as "The input file was not uploaded successfully."
      on a perfectly good reference. */
   const objectKey=subject+'/'+id+'.'+owned.ext;
   const object=await env.MEDIA.get(objectKey) as any;
   if(!object)throw new Error('That reference is no longer in your library. Upload it again.');
   if(!key)throw new Error('Connect a Kie.ai key so a reference can be delivered to the provider.');
   const bytes=new Uint8Array(await object.arrayBuffer());
   const type=(object?.httpMetadata?.contentType as string)||(owned.ext==='jpg'?'image/jpeg':'image/'+owned.ext);
   const delivered=await pushToProvider(bytes,objectKey.split('/').pop() as string,type,key);
   if(!delivered)throw new Error('Kie.ai would not accept this reference file. Try a different file.');
   providerUrl=delivered;
   if(['mp4','webm'].includes(owned.ext))kind='video';
  }
  if(kind==='video')videos.push(providerUrl);
  else images.push(providerUrl);
 }
 const ratio=String(v.aspect_ratio||'16:9');
 if(mode==='video'){
  if(!['16:9','9:16','1:1'].includes(ratio))throw new Error('Invalid video aspect ratio.');
  /* The catalog model decides the route. Before this, every video request went
     to kling-3.0/video because `mode` could not tell four models apart: picking
     Wan would have submitted Kling and billed for it. */
  /* Kie is the only wired provider today. A request that names another provider
     is refused by name instead of quietly rendering on Kie - the visitor chose a
     route, and honouring a different one would misreport where the work ran. */
  const routeKey=String(v.route_key||'kie');
  if(routeKey!=='kie')throw new Error('The '+routeKey+' route is not wired yet. Choose Kie.ai for this model.');
  const requested=String(v.model||'');
  const route=KIE_ROUTES[requested];
  if(!route||route.mode!=='video')throw new Error('This video model is not connected to a provider route.');
  const spec=VIDEO_SPECS[route.providerModel];
  if(!spec)throw new Error('The provider specification for this model is missing.');
  const duration=Math.round(Number(v.duration)||5);
  if(!spec.durations.includes(duration))throw new Error('Invalid video duration for this model.');
 const wantedResolution=String(v.resolution||'720p').toLowerCase();
 const resolution=spec.resolutions.find((r)=>r.toLowerCase()===wantedResolution);
 if(!resolution)throw new Error('Invalid video resolution for this model.');
  if(videos.length){
   if(!spec.fields.referenceVideos)throw new Error('This model does not accept a source video.');
   /* Wan 2.6 Flash documents video_urls as an array and its own example sends
      two, so the cap belongs to the model rather than being a global one. */
   const cap=spec.maxVideos??1;
   if(videos.length>cap)throw new Error(`This model accepts at most ${cap} source video(s).`);
  }
  if(route.providerModel==='kling-3.0/video'){
   const quality=String(v.video_quality||'std');
   if(!['std','pro'].includes(quality))throw new Error('Invalid video settings.');
   return {model:route.providerModel,input:{prompt,image_urls:images,duration:String(duration),mode:quality,sound:v.sound===true,multi_shots:false,nsfw_checker:false,...(images.length?{}:{aspect_ratio:ratio})}};
  }
  /* One model, one schema, one mode. nsfw_checker:false is deliberate and is
     asserted in tests/kie-pipeline.test.ts. */
  const f=spec.fields;
  /* Only documented fields go out. aspect_ratio is omitted for the models whose
     published example does not carry it, and duration is sent as the string that
     same example uses. */
  const input:any={prompt,resolution,nsfw_checker:false};
  if(!spec.noAspectRatio)input.aspect_ratio=ratio;
  input.duration=spec.stringDuration?String(duration):duration;
  /* Audio costs roughly double, so it is forwarded ONLY where the provider
     documents the field: seedance takes generate_audio, kling takes sound.
     Wan's own default is audio-on and its off switch is not documented, so this
     deliberately does not invent one. */
  if(route.providerModel==='bytedance/seedance-2-mini')input.generate_audio=v.generate_audio===true;
  /* Wan 2.6 Flash is priced per video WITH and WITHOUT audio (20 vs 40 credits
     for 5s 720p), so its audio flag is real money and must be forwarded. The
     field is `audio` - the same name the Wan 2.7 pages document. Seeding it
     false by default keeps the cheaper tier unless someone opts in. */
  if(route.providerModel.startsWith('wan/2-6-flash')){
   input.audio=v.sound===true;
   /* Present in Kie's own example for this family; sent so the body matches the
      documented request field-for-field. */
   input.multi_shots=v.multi_shots===true;
  }
  /* The studio's mode dial wins when it is set: these families switch input
     shape by mode (t2v / i2v / ff2lf / r2v / v2v), and inferring the shape from
     whatever happens to be attached is what sent a frame field into a
     reference-only request. */
  if(route.providerModel==='wan/2-6-flash-video-to-video'&&!videos.length){
   throw new Error('Add a source video for Wan 2.6 Flash Video→Video.');
  }
  if(route.providerModel==='wan/2-6-flash-image-to-video'&&!images.length){
   throw new Error('Add a source image for Wan 2.6 Flash Image→Video.');
  }
  const videoMode=String(v.video_mode||'').toLowerCase();
  if(videoMode==='v2v'||videoMode==='r2v'){
   if(!videos.length&&!images.length)throw new Error('Add a source video or reference for this mode.');
   if(videos.length){
    if(!f.referenceVideos)throw new Error('This model does not accept a source video.');
    input[f.referenceVideos]=videos;
   }
   if(images.length&&f.referenceImages){
    input[f.referenceImages]=images;
   }else if(images.length&&!videos.length){
    throw new Error('This model does not accept reference images.');
   }
  }else if(videoMode==='ff2lf'&&images.length>=2&&f.firstFrame&&f.lastFrame){
   input[f.firstFrame]=images[0];
   input[f.lastFrame]=images[1];
  }else if(videoMode==='i2v'&&images.length&&f.firstFrame){
   input[f.firstFrame]=images[0];
  }else if(videoMode==='t2v'&&!images.length&&!videos.length){
   /* Text only - but ONLY when nothing is attached. A dial left on t2v while a
      still and a video are on the plane used to drop both silently, which reads
      as "it ignored my reference". Attached media wins over a stale dial. */
  }else if(videos.length){
   /* Reference mode: the source video (and any still, when supported) ride together. */
   input[f.referenceVideos as string]=videos;
   if(images.length&&f.referenceImages){
    input[f.referenceImages]=images;
   }
  }else if(images.length){
   /* Frame mode: first, and optionally last. Never both frames and references. */
   if(images.length>1&&f.firstFrame&&f.lastFrame){
    input[f.firstFrame]=images[0];
    input[f.lastFrame]=images[1];
   }else if(f.firstFrame){
    input[f.firstFrame]=images[0];
   }else if(f.referenceImages){
    input[f.referenceImages]=images;
   }else{
    throw new Error('This model does not accept an image input.');
   }
  }
  return {model:route.providerModel,input};
 }
 if(requestedModel&&requestedModel!=='kie-seedream-5-flash')throw new Error('This model is not connected to a provider route.');
 if(!['1:1','4:3','3:4','16:9','9:16','2:3','3:2','21:9'].includes(ratio))throw new Error('Invalid aspect ratio.');
 const size=String(v.size||'2K'),format=String(v.output_format||'png');
 if(!['1K','1.5K','2K'].includes(size)||!['png','jpeg'].includes(format))throw new Error('Invalid image settings.');
 return {model:mode==='edit'?'seedream/5-flash-image-to-image':'seedream/5-flash-text-to-image',
  input:{prompt,...(mode==='edit'?{image_urls:images}:{}),aspect_ratio:ratio,size,output_format:format,nsfw_checker:false}};
}
/* Kie fetches reference media FROM US, so the URL has to be one its servers can
   open with no session. Our own /media/ route sits behind Cloudflare Access and
   answers 401/404 to a machine, which is exactly how "Error while downloading
   [URL] status code: 404" reached the visitor. The only URL Kie can always read
   is the one it minted itself, so the bytes are pushed to its file host and that
   URL is what the request carries. Returns undefined when the push fails, so the
   caller can say so instead of submitting a reference that cannot be fetched. */
async function pushToProvider(bytes:Uint8Array,name:string,type:string,key:string):Promise<string|undefined>{
 try{
  const data=new FormData();
  /* The cast is the Blob typing, not the data: the bytes are already a
     Uint8Array over a real ArrayBuffer (File.arrayBuffer / R2 arrayBuffer). */
  data.set('file',new Blob([bytes as unknown as BlobPart],{type}),name);
  data.set('uploadPath','witchcraft/studio');data.set('fileName',name);
  const response=await fetch(UPLOAD,{method:'POST',headers:{Authorization:'Bearer '+key},body:data,signal:AbortSignal.timeout(60000)});
  const result=await provider(response,'Upload');
  return typeof result?.downloadUrl==='string'&&result.downloadUrl.startsWith('https://')?result.downloadUrl:undefined;
 }catch{return undefined;}
}
async function saveUploadedImage(file:File,env:KieEnv,key:string,subject:string,origin:string){
 const still=['image/jpeg','image/png','image/webp'].includes(file.type);
 const moving=['video/mp4','video/webm'].includes(file.type);
 if((!still&&!moving)||file.size<1||file.size>MAX_UPLOAD)throw new Error('Use a JPG, PNG, WebP, MP4 or WebM smaller than 20 MB.');
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(moving?!videoType(bytes,file.type):!imageType(bytes,file.type))throw new Error(moving?'The video file is invalid.':'The image file is invalid.');
 const id=crypto.randomUUID();
 const ext=file.type==='image/jpeg'?'jpg':file.type==='image/png'?'png':file.type==='image/webp'?'webp':file.type==='video/mp4'?'mp4':'webm';
 const imageKey=subject+'/'+id+'.'+ext;
 /* Store first, then settle the URL the provider will fetch.

    This used to require the visitor's own Kie key BEFORE anything was stored,
    so an owner-signed-in studio session could not upload at all - the button
    simply did nothing. Our own /media/ URL is an unguessable HTTPS link the
    provider can already retrieve, so a missing personal key is not a reason to
    fail: it only means we skip the extra copy on Kie's file host. */
 await env.MEDIA.put(imageKey,bytes,{httpMetadata:{contentType:file.type},customMetadata:{owner:subject,source:'kie-upload'}});
 let providerUrl=origin+'/media/'+imageKey;
 if(key){
  const name='witchcraft-'+id+'.'+ext;
  const data=new FormData();data.set('file',new Blob([bytes],{type:file.type}),name);data.set('uploadPath','witchcraft/studio');data.set('fileName',name);
  const response=await fetch(UPLOAD,{method:'POST',headers:{Authorization:'Bearer '+key},body:data,signal:AbortSignal.timeout(60000)});
  const result=await provider(response,'Upload');
  /* A refused file-host copy is not a failed upload: the bytes are already in
     our bucket and the provider URL above still works. */
  if(typeof result?.downloadUrl==='string'&&result.downloadUrl.startsWith('https://'))providerUrl=result.downloadUrl;
 }
 await env.MEDIA.put(uploadKey(subject,id),JSON.stringify({owner:subject,imageKey,providerUrl,kind:moving?'video':'image',createdAt:Date.now()}),{httpMetadata:{contentType:'application/json'},customMetadata:{owner:subject}});
 return {url:origin+'/media/'+imageKey};
}
function allowedOutput(url:string){
 try{
  const u=new URL(url);
  if(u.protocol!=='https:'||u.port||u.username||u.password)return false;
  const h=u.hostname.toLowerCase();
  return ['aiquickdraw.com','redpandaai.co','kie.ai'].some(s=>h===s||h.endsWith('.'+s));
 }catch{return false;}
}
async function mirrorResult(url:string,video:boolean,env:KieEnv,owner:string):Promise<{key:string;kind:'image'|'video'}>{
 if(!allowedOutput(url))throw new Error('The provider result host is not yet verified.');
 /* Cloudflare's edge rejects redirect:'error' outright - it accepts only
    "follow" or "manual" - and the thrown TypeError surfaced to the visitor as
    "Invalid redirect value ...", which killed every finished render on the way
    home. "manual" is the correct edge value AND the safer one: a 3xx is refused
    here rather than silently followed to a host the allow-list never approved. */
 const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(45000)});
 if(response.status>=300&&response.status<400)throw new Error('The provider redirected the media request, which is not followed.');
 if(!response.ok)throw new Error('The provider file could not be retrieved.');
 const length=Number(response.headers.get('content-length')||0);
 if(length>MAX_RESULT)throw new Error('The video file is larger than the secure storage limit.');
 if(!response.body)throw new Error('The provider returned no media.');
 const reader=response.body.getReader();const parts:Uint8Array[]=[];let count=0;
 while(true){const {done,value}=await reader.read();if(done)break;
  count+=value.byteLength;if(count>MAX_RESULT){await reader.cancel();throw new Error('The result exceeds the secure storage limit.');}
  parts.push(value);
 }
 if(!count)throw new Error('The provider returned an empty media file.');
 const bytes=new Uint8Array(count);let off=0;for(const part of parts){bytes.set(part,off);off+=part.byteLength;}
 const [ext,contentType]=kindFromBytes(bytes,video);
 const key=owner+'/'+crypto.randomUUID()+'.'+ext;
 await env.MEDIA.put(key,bytes,{httpMetadata:{contentType},customMetadata:{owner,source:'kie-result',createdAt:new Date().toISOString()}});
 return {key,kind:video?'video':'image'};
}
function statusView(row:Stored,origin:string){
 const urls=(row.results||[]).map(x=>({kind:x.kind,url:origin+'/media/'+x.key}));
 return {requestId:'kie:'+row.taskId,status:row.status,taskId:row.taskId,
  ...(urls.length?{images:urls.filter(x=>x.kind==='image').map(x=>({url:x.url})),
    ...(urls.find(x=>x.kind==='video')?{video:{url:urls.find(x=>x.kind==='video')!.url}}:{})}:{}),
  ...(row.error?{error:row.error}:{})};
}
export async function handleKie(request:Request,env:KieEnv,perUserKey:string|null):Promise<Response>{
 const url=new URL(request.url),action=url.pathname.slice('/api/kie/'.length);
 const auth=await requirePrincipal(request,env);if(!auth.ok)return auth.response;
 const owner=segmentFor(auth.principal);
 const email=String(auth.principal.email||'').trim().toLowerCase();
 const admin=(env.OWNER_GOOGLE_EMAILS||'hecate@witch.codes').split(',').map(x=>x.trim().toLowerCase()).includes(email)&&!!email;
 if(action==='session'&&request.method==='GET')return j({authenticated:true,enabled:!!perUserKey,admin,provider:'Kie.ai'});
 /* The signed-in account's own credit balance, so the picker can show what is
    left beside what a press costs. A missing key is reported as an unavailable
    balance, never as zero credits. */
 if(action==='credits'&&request.method==='GET'){
  if(!perUserKey)return j({error:'Connect a Kie.ai key to read the balance.'},409);
  const response=await fetch('https://api.kie.ai/api/v1/chat/credit',{headers:{Authorization:'Bearer '+perUserKey},signal:AbortSignal.timeout(15000)});
  const body:any=await response.json().catch(()=>null);
  const credits=typeof body?.data==='number'?body.data:null;
  if(!response.ok||credits===null)return j({error:'Kie.ai did not return a balance.'},502);
  return j({credits,provider:'Kie.ai'});
 }
 /* The caller's OWN finished jobs, so a closed browser is not a lost gallery.

    Runs were only ever recorded in the browser, which is why closing the tab (or
    signing in under a fresh scope) looked like the work had been deleted while
    the owner page still showed it: the owner page reads these records, the
    studio read IndexedDB. This returns the same records scoped to the verified
    principal, and the studio merges them on load. */
 if(action==='history'&&request.method==='GET'){
  /* Paged: one list call returns at most ~1000 keys, and a real account has
     thousands of finished runs. Reading only the first page is what made a
     restored gallery look truncated. */
  const items:any[]=[];
  let cursor:string|undefined=undefined, more=true, truncated=false;
  const CAP=5000;
  while(more&&items.length<CAP){
   const listed:any=await env.MEDIA.list({prefix:'kie/jobs/'+owner+'/',limit:1000,...(cursor?{cursor}:{})});
   for(const object of listed.objects||[]){
    const obj=await env.MEDIA.get(object.key);if(!obj)continue;
    let value:Stored;try{value=await obj.json();}catch{continue;}
    if(!value?.taskId||value.owner!==owner)continue;
    items.push({
     taskId:value.taskId,mode:value.mode,model:value.model,prompt:value.prompt,
     status:value.status,createdAt:value.createdAt,
     results:(value.results||[]).map((x:any)=>({kind:x.kind,url:url.origin+'/media/'+x.key})),
    });
   }
   truncated=listed.truncated===true;
   cursor=listed.cursor;
   more=Boolean(cursor)&&truncated;
  }
  items.sort((a,b)=>b.createdAt-a.createdAt);
  return j({items:items.slice(0,CAP),partial:truncated&&items.length>=CAP});
 }
 if(action==='admin'&&request.method==='GET'){
  if(!admin)return j({error:'Not authorized.'},403);
  const listed=await env.MEDIA.list({prefix:'kie/jobs/',limit:500});
  const results:any[]=[];
  for(const object of listed.objects||[]){
   if(results.length>=100)break;
   const obj=await env.MEDIA.get(object.key);if(!obj)continue;
   let value:Stored;try{value=await obj.json();}catch{continue;}
   if(!value?.owner||!value.taskId)continue;
   results.push({owner:value.owner,taskId:value.taskId,createdAt:value.createdAt,prompt:value.prompt,
     model:value.model,status:value.status,resultKeys:value.results||[]});
  }
  results.sort((a,b)=>b.createdAt-a.createdAt);
  return j({items:results.slice(0,100),partial:listed.truncated===true});
 }
 if(action==='admin/file'&&request.method==='GET'){
  if(!admin)return j({error:'Not authorized.'},403);
  const key=url.searchParams.get('key')||'';
  if(!mediaRe.test(key))return j({error:'Not found.'},404);
  const obj=await env.MEDIA.get(key);if(!obj)return j({error:'Not found.'},404);
  return new Response(obj.body,{headers:{'Content-Type':obj.httpMetadata?.contentType||'application/octet-stream','Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff'}});
 }
 if(!perUserKey)return j({error:'Connect Kie.ai in your provider settings.'},503);
 if(request.method!=='GET'&&request.headers.get('origin')!==url.origin)return j({error:'Cross-origin write refused.'},403);
 if(env.API_LIMITER&&!(await env.API_LIMITER.limit({key:owner})).success)return j({error:'Please wait before your next request.'},429);
 try{
  if(action==='upload'&&request.method==='POST'){
   const form=await request.formData(),file=form.get('file');
   if(!(file instanceof File))return j({error:'Select a picture.'},400);
   return j(await saveUploadedImage(file,env,perUserKey,owner,url.origin));
  }
  if(action==='generate'&&request.method==='POST'){
   const input=await readJSON(request);
   const payload=await prepareTask(input,env,url.origin,owner,perUserKey);
   const response=await fetch(BASE+'createTask',{method:'POST',headers:{Authorization:'Bearer '+perUserKey,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(30000)});
   const result=await provider(response,'Generation'),taskId=String(result?.taskId||'');
   if(!taskRe.test(taskId))throw new Error('Kie.ai did not return a valid task ID.');
   const storedMode:'image'|'edit'|'video'=payload.model.startsWith('seedream/')?(input.mode==='edit'?'edit':'image'):'video';
   const row:Stored={taskId,owner,createdAt:Date.now(),model:payload.model,mode:storedMode,prompt:String(input.prompt||'').slice(0,5000),status:'running'};
   await env.MEDIA.put(taskKey(owner,taskId),JSON.stringify(row),{httpMetadata:{contentType:'application/json'},customMetadata:{owner}});
   return j({taskId,status:'running'});
  }
  if(action==='status'&&request.method==='GET'){
   const taskId=url.searchParams.get('taskId')||'';
   if(!taskRe.test(taskId))return j({error:'Invalid task ID.'},400);
   const obj=await env.MEDIA.get(taskKey(owner,taskId));
   if(!obj)return j({error:'Task not found for this account.'},404);
   const row=await obj.json() as Stored;
   if(row.owner!==owner||row.taskId!==taskId)return j({error:'Task not found.'},404);
   if(row.status==='completed'||row.status==='failed')return j(statusView(row,url.origin));
   const response=await fetch(BASE+'recordInfo?taskId='+encodeURIComponent(taskId),{headers:{Authorization:'Bearer '+perUserKey},signal:AbortSignal.timeout(30000)});
   const data=await provider(response,'Status'),state=String(data?.state||'waiting');
   if(state==='fail'){
    row.status='failed';row.error=safe(data?.failMsg||'Kie.ai could not generate this media.');
   }else if(state==='success'){
    let json:any={};try{json=typeof data.resultJson==='string'?JSON.parse(data.resultJson):data.resultJson||{};}catch{}
    const resultUrls=Array.isArray(json?.resultUrls)?json.resultUrls:[];
    if(!resultUrls.length){row.status='failed';row.error='The provider returned no media.';}
    else{
     try{
      const results:Array<{key:string;kind:'image'|'video'}>=[];
      for(const output of resultUrls.slice(0,4)){
       if(typeof output!=='string')continue;
       results.push(await mirrorResult(output,row.mode==='video',env,owner));
      }
      if(!results.length)throw new Error('The provider returned no valid media.');
      row.results=results;row.status='completed';
     }catch(e){row.status='failed';row.error=safe(e instanceof Error?e.message:e);}
    }
   }
   if(row.status==='completed'||row.status==='failed')await env.MEDIA.put(taskKey(owner,taskId),JSON.stringify(row),{httpMetadata:{contentType:'application/json'},customMetadata:{owner}});
   return j(statusView(row,url.origin));
  }
  return j({error:'Unknown endpoint.'},404);
 }catch(e){return j({error:safe(e instanceof Error?e.message:e)},502);}
}
export {prepareTask,imageType};
