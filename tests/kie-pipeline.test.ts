import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createSign } from "node:crypto";
import worker from "../worker/index";
import { fakeR2, pngBytes, mp4Bytes } from "./fake-r2";

const origin = "https://studio.test";
const issuer = "https://kie-test-20261101.cloudflareaccess.com";
const audience = "kie-test-audience";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const kid = "kie-fixture-key";
const jwk = { ...(publicKey.export({ format: "jwk" }) as any), kid, alg: "RS256", use: "sig" };
const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64url");
function jwt(sub: string, email: string) {
  const head = b64(JSON.stringify({ alg: "RS256", typ: "JWT", kid }));
  const now = Math.floor(Date.now() / 1000);
  const body = b64(JSON.stringify({ iss: issuer, aud: audience, sub, email, type: "app", iat: now - 5, exp: now + 600 }));
  const s = createSign("RSA-SHA256"); s.update(head + "." + body); s.end();
  return head + "." + body + "." + b64(s.sign(privateKey));
}
const token = jwt("owner-subject", "owner@test.example");
const other = jwt("another-subject", "other@test.example");
const r2 = fakeR2();
const oldPut = r2.put.bind(r2);
r2.put = async (key: string, value: unknown, opts?: any) => oldPut(key, value instanceof Uint8Array ? Buffer.from(value) : value, opts);
const env: any = {
  TEAM_DOMAIN: issuer,
  ACCESS_AUD: audience,
  OWNER_GOOGLE_EMAILS: "owner@test.example,other@test.example",
  KIE_API_KEY: "test-kie-api-key-with-no-real-credit",
  SESSION_SECRET: "test-only-session-secret-value-32-plus-characters",
  HF_API_BASE_URL: "https://api.higgsfield.ai",
  MEDIA: r2,
  ASSETS: { fetch: async () => new Response("ok", {status: 200}) },
  API_LIMITER: {limit: async () => ({success: true})},
};
const taskModels = new Map<string, string>();
let callNumber = 0;
const metrics = { certs: 0, uploads: 0, create: 0, status: 0, outputs: 0 };
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: any, init?: RequestInit) => {
  const u = typeof input === "string" ? input : input instanceof URL ? String(input) : input.url || String(input);
  if (u.includes("/cdn-cgi/access/certs")) {
    metrics.certs++;
    return new Response(JSON.stringify({keys:[jwk]}), {status:200,headers:{"Content-Type":"application/json"}});
  }
  if (u === "https://kieai.redpandaai.co/api/file-stream-upload") {
    metrics.uploads++;
    return new Response(JSON.stringify({code:200,msg:"success",data:{downloadUrl:"https://kieai.redpandaai.co/outputs/test.png"}}), {status:200,headers:{"Content-Type":"application/json"}});
  }
  if (u === "https://api.kie.ai/api/v1/jobs/createTask") {
    const payload = JSON.parse(String(init?.body || "{}"));
    assert.ok(payload.model.includes("seedream") || payload.model.includes("kling"));
    assert.ok(typeof payload.input.prompt === "string");
    const id = "task_smoke_" + (++callNumber);
    taskModels.set(id,payload.model);
    metrics.create++;
    return new Response(JSON.stringify({code:200,msg:"success",data:{taskId:id}}), {status:200,headers:{"Content-Type":"application/json"}});
  }
  if (u.startsWith("https://api.kie.ai/api/v1/jobs/recordInfo?taskId=")) {
    const id = new URL(u).searchParams.get("taskId")!;
    assert.ok(taskModels.has(id));
    const model = taskModels.get(id)!;
    const url = model.includes("kling") ? "https://cdn.kie.ai/test-result.mp4" : "https://static.aiquickdraw.com/test-result.png";
    metrics.status++;
    return new Response(JSON.stringify({code:200,msg:"success",data:{state:"success",resultJson:JSON.stringify({resultUrls:[url]})}}), {status:200,headers:{"Content-Type":"application/json"}});
  }
  if (u === "https://static.aiquickdraw.com/test-result.png") {
    metrics.outputs++;
    return new Response(pngBytes(), {status:200,headers:{"Content-Type":"image/png"}});
  }
  if (u === "https://cdn.kie.ai/test-result.mp4") {
    metrics.outputs++;
    return new Response(mp4Bytes(), {status:200,headers:{"Content-Type":"video/mp4"}});
  }
  throw new Error("Unexpected fetch in Kie pipeline test: " + u);
}) as typeof fetch;
function request(path: string, who: string | null = token, method="GET", body?: BodyInit): Request {
  const h = new Headers();
  if (who) h.set("cf-access-jwt-assertion", who);
  if (method !== "GET") h.set("Origin",origin);
  if (method !== "GET" && typeof body === "string") h.set("Content-Type","application/json");
  return new Request(origin + path, {method,headers:h,body});
}
async function generate(who: string, body: object) {
  const response = await worker.fetch(request("/api/kie/generate",who,"POST",JSON.stringify(body)),env);
  assert.equal(response.status,200,'Kie generate must succeed');
  const data: any = await response.json();
  assert.equal(data.status,"running"); assert.ok(data.taskId);
  const view = await worker.fetch(request("/api/kie/status?taskId="+encodeURIComponent(data.taskId),who),env);
  assert.equal(view.status,200,'Kie status must succeed');
  return view.json() as Promise<any>;
}
test("Kie video routes: four models, four provider ids, filters off",{concurrency:1},async()=>{
 const {KIE_ROUTES,prepareTask}=await import("../worker/kie.ts");
 assert.equal(KIE_ROUTES["kie-wan-2-6-flash-i2v"]?.providerModel,"wan/2-6-flash-image-to-video");
 assert.equal(KIE_ROUTES["kie-wan-2-6-flash-v2v"]?.providerModel,"wan/2-6-flash-video-to-video");
 await assert.rejects(()=>prepareTask({mode:"video",model:"kie-wan-2-6-flash-i2v",prompt:"a gem",duration:"5",resolution:"720p"},env as any,origin,"p_"+ "0".repeat(32)),/Add a source image/);
 await assert.rejects(()=>prepareTask({mode:"video",model:"kie-wan-2-6-flash-v2v",prompt:"a gem",duration:"5",resolution:"720p"},env as any,origin,"p_"+ "0".repeat(32)),/Add a source video/);
 const expected:Record<string,string>={
  "kie-wan-3-prime":"wan/3-0-video-prime",
  "kie-wan-3":"wan/3-0-video",
  "kie-wan-2-2":"wan/2-2-a14b-text-to-video-turbo",
  "kie-seedance-2-mini":"bytedance/seedance-2-mini",
 };
 for(const [catalog,providerModel] of Object.entries(expected)){
  assert.equal(KIE_ROUTES[catalog]?.providerModel,providerModel,catalog+" must route to its own provider model");
  const built:any=await prepareTask({mode:"video",model:catalog,prompt:"a gem",duration:"5",resolution:"720p",aspect_ratio:"16:9"},env as any,origin,"p_"+ "0".repeat(32));
  assert.equal(built.model,providerModel,catalog+" must submit the provider model, not a default");
  assert.equal(built.input.nsfw_checker,false,catalog+" must submit with the NSFW filter off");
  assert.ok(!("image_urls" in built.input),"text-to-video must not send an empty image list");
 }
 /* A video request with no model cannot be routed, and must say so instead of
    quietly submitting Kling. */
 await assert.rejects(()=>prepareTask({mode:"video",prompt:"a gem"},env as any,origin,"p_"+ "0".repeat(32)),/provider route/);
});

test("Kie authenticated full image/edit/video pipeline and account isolation, mocked provider (NO credits used)",{concurrency:1},async()=>{
 try{
  const guest = await worker.fetch(request("/api/kie/session",null),env);
  assert.equal(guest.status,401);
  const owner = await worker.fetch(request("/api/kie/session",token),env);
  assert.equal(owner.status,200);
  const ownerStatus:any=await owner.json(); assert.equal(ownerStatus.enabled,true);assert.equal(ownerStatus.authenticated,true);
  const form=new FormData();form.set("file",new File([pngBytes()],"smoke.png",{type:"image/png"}));
  const uploaded=await worker.fetch(request("/api/kie/upload",token,"POST",form),env);
  assert.equal(uploaded.status,200,'Kie upload must succeed');
  const imageUrl=(await uploaded.json() as any).url as string;
  assert.ok(imageUrl.startsWith(origin+"/media/p_"));
  const pic=await generate(token,{mode:"image",prompt:"original studio gem",aspect_ratio:"1:1",size:"1K",output_format:"png"});
  assert.equal(pic.status,"completed");assert.equal(pic.images.length,1);
  const storedPic=await worker.fetch(request(new URL(pic.images[0].url).pathname,token),env);
  assert.equal(storedPic.status,200);
  assert.equal(storedPic.headers.get("content-type"),"image/png");
  const edit=await generate(token,{mode:"edit",prompt:"make the gem red",image_urls:[imageUrl],aspect_ratio:"1:1",size:"1K",output_format:"png"});
  assert.equal(edit.status,"completed");assert.ok(edit.images[0].url.startsWith(origin));
  /* The catalog model id is part of the contract now: it is what selects the
     provider route. A request without it is refused rather than guessed. */
  const movie=await generate(token,{mode:"video",model:"kie-kling-3",prompt:"original gemstone rotating",duration:"5",video_quality:"std",sound:false,aspect_ratio:"16:9"});
  assert.equal(movie.status,"completed");assert.ok(movie.video.url.startsWith(origin));
  const mediaB=await worker.fetch(request(new URL(pic.images[0].url).pathname,other),env);
  assert.equal(mediaB.status,404,"Other accounts must not see saved media");
  const editB=await worker.fetch(request("/api/kie/generate",other,"POST",JSON.stringify({mode:"edit",prompt:"steal",image_urls:[imageUrl],aspect_ratio:"1:1",size:"1K",output_format:"png"})),env);
  assert.ok(editB.status>=400);
  const id=pic.taskId || pic.requestId?.replace(/^kie:/,"");
  if (id) {
    const otherStatus=await worker.fetch(request("/api/kie/status?taskId="+id,other),env);
    assert.equal(otherStatus.status,404);
  }
  console.log("KIE_MOCK_PIPELINE",metrics,"PASSED");
 }finally {
  globalThis.fetch=realFetch;
 }
});
