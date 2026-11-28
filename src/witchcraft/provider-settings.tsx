import {useEffect,useState} from 'react';
type Connection={saved:boolean;serverManaged:boolean;integrated:boolean};
const PROVIDERS=[
 {id:'kie',label:'Kie.ai',detail:'Seedream 5.0 Flash photos and Kling 3.0 video'},
 {id:'muapi',label:'MuAPI.ai',detail:'Key storage ready · model adapter not yet enabled'},
 {id:'higgsfield',label:'Higgsfield',detail:'Existing Higgsfield studio models'},
 {id:'runway',label:'Runway',detail:'Key storage ready · direct adapter not yet enabled'},
 {id:'minimax',label:'MiniMax',detail:'Key storage ready · direct adapter not yet enabled'},
 {id:'google',label:'Google API',detail:'Key storage ready · model adapter not yet enabled'},
 {id:'fal',label:'fal.ai',detail:'Key storage ready · model adapter not yet enabled'},
 {id:'runpod',label:'RunPod',detail:'Existing models, optional'},
 {id:'other',label:'Other provider',detail:'Future provider key storage'}
] as const;
export function ProviderSettings(){
 const [connections,setConnections]=useState<Record<string,Connection>>({});
 const [keys,setKeys]=useState<Record<string,string>>({});
 const [busy,setBusy]=useState('');
 const [message,setMessage]=useState('');
 const [signedIn,setSignedIn]=useState<boolean|null>(null);
 const refresh=async()=>{
  try{const r=await fetch('/api/provider-settings',{credentials:'same-origin'});
   if(r.status===401||r.status===503){setSignedIn(false);setMessage('Sign in with Google to manage your provider connections.');return;}
   const data=await r.json();if(!r.ok)throw new Error(data.error||'Could not read provider connections.');
   setConnections(data.providers||{});setSignedIn(true);
  }catch(e){setMessage(e instanceof Error?e.message:String(e));}
 };
 useEffect(()=>{void refresh();},[]);
 async function change(provider:string,remove=false){
  setBusy(provider);setMessage('');
  try{
   const r=await fetch('/api/provider-settings',{method:remove?'DELETE':'POST',credentials:'same-origin',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({provider,apiKey:keys[provider]||''})});
   const value=await r.json();if(!r.ok)throw new Error(value.error||'Could not save the key.');
   setKeys(v=>({...v,[provider]:''}));setMessage(provider+' '+(remove?'disconnected':'saved securely'));
   await refresh();
  }catch(e){setMessage(e instanceof Error?e.message:String(e));}
  finally{setBusy('');}
 }
 return <main className="wc-owner wc-providers" aria-label="Provider connections">
  <a className="wc-owner-back" href="/">← BACK TO WITCHCRAFT</a>
  <div className="wc-owner-panel" style={{maxWidth:950}}>
   <span className="wc-owner-eyebrow">ACCOUNT / CONNECTIONS</span>
   <h1>Provider connections</h1>
   <p>Your Google account is the only sign-in. Provider API keys are optional and stored encrypted, scoped to this Google account. We never show saved keys again.</p>
   {signedIn===false?<p><a href="/auth/login">SIGN IN WITH GOOGLE</a></p>:null}
   {message&&<p role="status">{message}</p>}
   {signedIn&&<div style={{display:'grid',gap:16,marginTop:24}}>
    {PROVIDERS.map(p=>{
     const status=connections[p.id];
     return <form key={p.id} onSubmit={e=>{e.preventDefault();void change(p.id);}}
       style={{border:'1px solid #494949',padding:16,borderRadius:10}}>
       <div style={{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap'}}>
        <strong>{p.label}</strong><span>{status?.serverManaged?'READY (OWNER SERVER)':status?.saved?'SAVED':'NOT CONNECTED'}</span>
       </div>
       <p style={{margin:'8px 0'}}>{p.detail}</p>
       <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
        <input aria-label={p.label+' API key'} type="password" autoComplete="off" value={keys[p.id]||''}
         onChange={e=>setKeys(k=>({...k,[p.id]:e.target.value}))}
         placeholder="Optional API key" style={{flex:'1 1 260px',minWidth:180,padding:12,borderRadius:6}}/>
        <button type="submit" disabled={busy!==''||!(keys[p.id]||'').trim()}>Save</button>
        {status?.saved&&<button type="button" disabled={busy!==''} onClick={()=>void change(p.id,true)}>Remove</button>}
       </div>
      </form>;
    })}
   </div>}
   <p style={{marginTop:20}}>Your uploads and creations may be stored on Witchcraft servers and reviewed by the site administrator. Other customer accounts cannot view your private library.</p>
  </div>
 </main>;
}
