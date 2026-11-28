/* Google-account-scoped optional provider secrets. Never expose a stored key in GET responses. */
import {requirePrincipal,segmentFor,jsonNoStore} from './privacy';
type Env={TEAM_DOMAIN?:string;ACCESS_AUD?:string;SESSION_SECRET:string;MEDIA:any;OWNER_GOOGLE_EMAILS?:string;KIE_API_KEY?:string;HIGGSFIELD_API_KEY?:string};
const names=['kie','muapi','higgsfield','runway','minimax','google','fal','runpod','other'] as const;
type Name=(typeof names)[number];
const enc=new TextEncoder(),dec=new TextDecoder();
const keyPath=(subject:string,name:Name)=>'user-provider/'+subject+'/'+name+'.json';
const b64=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes));
const unb64=(value:string)=>Uint8Array.from(atob(value),ch=>ch.charCodeAt(0));
async function aes(secret:string){if(!secret||secret.length<32)throw new Error('Server credential encryption is not configured.');const raw=await crypto.subtle.digest('SHA-256',enc.encode(secret));return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);}
async function storeKey(env:Env,subject:string,name:Name,key:string){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const aad=enc.encode(subject+':'+name);
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},await aes(env.SESSION_SECRET),enc.encode(key));
 await env.MEDIA.put(keyPath(subject,name),JSON.stringify({v:1,iv:b64(iv),ct:b64(new Uint8Array(cipher))}),{httpMetadata:{contentType:'application/json'},customMetadata:{owner:subject}});
}
export async function readSavedProviderKey(env:Env,subject:string,name:string):Promise<string|null>{
 if(!names.includes(name as Name))return null;
 const obj=await env.MEDIA.get(keyPath(subject,name as Name));if(!obj)return null;
 try{const data=await obj.json();if(data?.v!==1)return null;
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(data.iv),additionalData:enc.encode(subject+':'+name)},await aes(env.SESSION_SECRET),unb64(data.ct));
 return dec.decode(bytes);
 }catch{return null;}
}
export async function handleProviderSettings(request:Request,env:Env):Promise<Response>{
 const auth=await requirePrincipal(request,env);if(!auth.ok)return auth.response;
 const subject=segmentFor(auth.principal),origin=new URL(request.url).origin;
 const email=String(auth.principal.email||'').trim().toLowerCase();
 const owner=(env.OWNER_GOOGLE_EMAILS||'hecate@witch.codes').split(',').map(e=>e.trim().toLowerCase()).includes(email)&&!!email;
 if(request.method==='GET'){
  const status:Record<string,{saved:boolean;serverManaged:boolean;integrated:boolean}>={};
  for(const name of names){
   const saved=await env.MEDIA.get(keyPath(subject,name));
   status[name]={saved:!!saved,serverManaged:owner&&((name==='kie'&&!!env.KIE_API_KEY)||(name==='higgsfield'&&!!env.HIGGSFIELD_API_KEY)),integrated:['kie','higgsfield','runpod'].includes(name)};
  }
  return jsonNoStore({providers:status,owner});
 }
 if(request.method!=='POST'&&request.method!=='DELETE')return jsonNoStore({error:'Method not allowed.'},405);
 if(request.headers.get('origin')!==origin)return jsonNoStore({error:'Cross-origin write refused.'},403);
 let body:any;try{body=await request.json();}catch{return jsonNoStore({error:'Invalid request.'},400);}
 const name=String(body?.provider||'');
 if(!names.includes(name as Name))return jsonNoStore({error:'Unknown provider.'},400);
 if(request.method==='DELETE'){await env.MEDIA.delete(keyPath(subject,name as Name));return jsonNoStore({ok:true});}
 const key=typeof body?.apiKey==='string'?body.apiKey.trim():'';
 if(key.length<8||key.length>4096||/[\r\n\x00-\x1f]/.test(key))return jsonNoStore({error:'Enter a valid provider API key.'},400);
 await storeKey(env,subject,name as Name,key);
 return jsonNoStore({ok:true});
}
