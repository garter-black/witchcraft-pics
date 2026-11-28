/* Read-only administrator review of media actually stored in this site's R2 bucket.
   A verified Access identity AND owner-email allowlist are both required. */
import {requirePrincipal,jsonNoStore} from './privacy';
type Env={TEAM_DOMAIN?:string;ACCESS_AUD?:string;OWNER_GOOGLE_EMAILS?:string;MEDIA:any};
const keyRE=/^p_[a-f0-9]{32}\/[a-f0-9-]{36}\.(png|jpe?g|webp|mp4|webm)$/;
function allowed(email:string,env:Env){return !!email&&(env.OWNER_GOOGLE_EMAILS||'hecate@witch.codes').split(',').map(e=>e.trim().toLowerCase()).includes(email.toLowerCase());}
export async function handleAdminMedia(request:Request,env:Env):Promise<Response>{
 if(request.method!=='GET')return jsonNoStore({error:'Method not allowed.'},405);
 const auth=await requirePrincipal(request,env);if(!auth.ok)return auth.response;
 if(!allowed(String(auth.principal.email||''),env))return jsonNoStore({error:'Owner Google account required.'},403);
 const url=new URL(request.url),action=url.pathname.slice('/api/admin/media'.length);
 if(action==='/file'){
  const key=url.searchParams.get('key')||'';if(!keyRE.test(key))return jsonNoStore({error:'Not found.'},404);
  const object=await env.MEDIA.get(key);if(!object)return jsonNoStore({error:'Not found.'},404);
  return new Response(object.body,{headers:{'Content-Type':object.httpMetadata?.contentType||'application/octet-stream','Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff'}});
 }
 if(action!=='')return jsonNoStore({error:'Not found.'},404);
 const cursor=url.searchParams.get('cursor')||undefined;
 const list=await env.MEDIA.list({prefix:'p_',limit:500,...(cursor?{cursor}:{})});
 const items=[];
 for(const obj of list.objects||[]){
  if(!keyRE.test(obj.key))continue;
  items.push({key:obj.key,owner:obj.key.slice(0,34),size:obj.size,
    type:obj.httpMetadata?.contentType||'',uploaded:obj.uploaded||null});
 }
 return jsonNoStore({items,cursor:list.truncated?list.cursor:null,partial:!!list.truncated});
}
