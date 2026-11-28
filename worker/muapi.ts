/* MuAPI adapter — submit, then poll.

   MuAPI's documented contract (api.muapi.ai/docs/api-reference):
     POST https://api.muapi.ai/api/v1/{endpoint}   x-api-key: ...
       -> { request_id, status, cost }
     GET  https://api.muapi.ai/api/v1/predictions/{request_id}/result
       -> { status, outputs | output | url ... }

   Two rules hold here, same as the Kie adapter:
   1. The visitor's own key, never a pooled one. No key, no submit.
   2. Results are mirrored into our R2 and served from /media/, because provider
      result URLs expire and an expired URL is indistinguishable from a deleted
      render - the exact failure that made the gallery look empty before.
*/
import { requirePrincipal, segmentFor, jsonNoStore } from "./privacy";

type MuEnv = {
  MEDIA: { get: (k: string) => Promise<any>; put: (k: string, v: any, o?: any) => Promise<any>; list: (o: any) => Promise<any> };
  API_LIMITER?: { limit: (p: { key: string }) => Promise<{ success: boolean }> };
};

const BASE = "https://api.muapi.ai/api/v1";
const MAX_RESULT = 96 * 1024 * 1024;
const jobKey = (subject: string, id: string) => "muapi/jobs/" + subject + "/" + id + ".json";
const safe = (v: unknown) => String(v || "Request failed").replace(/https?:\/\/[^\s"'<>]+/gi, "[URL]").slice(0, 200);
const j = (v: unknown, status = 200) => jsonNoStore(v, status);

/** Catalog model -> MuAPI endpoint. Only reviewed routes; a model absent here
    cannot be submitted even if the visitor types its name. */
/* VERIFIED AGAINST THE LIVE API, not against prose.
   Each path below answered a POST with an empty body, and the documented
   validation error named the fields it requires. A 404 means the path does not
   exist and must never be wired:
     seedance-2-text-to-video        422 needs [prompt]
     seedance-2-image-to-video       422 needs [prompt, images_list]
     seedance-2-first-last-frame     422 needs [prompt, images_list]
     seedance-2-first-last-frame-fast 422 needs [prompt, images_list]
     seedance-2-i2v                  404  <- what was here before; wrong
     seedance-2, seedance-2-mini     404
   The previous entry pointed at /api/v1/seedance-2-i2v and would have failed on
   the first real request. */
export const MUAPI_ROUTES: Record<string, { endpoint: string; kind: "image" | "video"; shape: "images_list" | "image_url" }> = {
  /* shapes come from the live 422 of each endpoint, not from a shared guess:
       seedance-2-image-to-video   -> prompt, images_list
       minimax-h3-image-to-video   -> prompt, image_url
       minimax-h3-...-spicy        -> image_url (prompt optional)
       veo3.1-image-to-video       -> prompt, image_url                                */
  "kie-seedance-2-mini": { endpoint: "/api/v1/seedance-2-image-to-video", kind: "video", shape: "images_list" },
  "muapi-minimax-h3": { endpoint: "/api/v1/minimax-h3-image-to-video", kind: "video", shape: "image_url" },
  "muapi-minimax-h3-spicy": { endpoint: "/api/v1/minimax-h3-image-to-video-spicy", kind: "video", shape: "image_url" },
  "muapi-veo-3-1": { endpoint: "/api/v1/veo3.1-image-to-video", kind: "video", shape: "image_url" },
  "muapi-veo-3-1-fast": { endpoint: "/api/v1/veo3.1-fast-image-to-video", kind: "video", shape: "image_url" },
};

export function pickOutput(body: any): string | undefined {
  const candidates: unknown[] = [body?.output, body?.outputs, body?.url, body?.result, body?.data];
  for (const c of candidates) {
    if (typeof c === "string" && c.startsWith("https://")) return c;
    if (Array.isArray(c)) {
      const first = c.find((x) => typeof x === "string" && x.startsWith("https://"));
      if (typeof first === "string") return first;
    }
  }
  return undefined;
}

async function mirror(url: string, kind: "image" | "video", env: MuEnv, owner: string) {
  const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(60000) });
  if (response.status >= 300 && response.status < 400) throw new Error("The provider redirected the result, which is not followed.");
  if (!response.ok) throw new Error("The provider result could not be retrieved.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!bytes.length) throw new Error("The provider returned an empty file.");
  if (bytes.length > MAX_RESULT) throw new Error("The result is larger than the secure storage limit.");
  const type = response.headers.get("content-type") || (kind === "video" ? "video/mp4" : "image/png");
  const ext = type.includes("mp4") ? "mp4" : type.includes("webm") ? "webm" : type.includes("jpeg") ? "jpg" : "png";
  const key = owner + "/" + crypto.randomUUID() + "." + ext;
  await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: type }, customMetadata: { owner, source: "muapi-result" } });
  return { key, kind };
}

/* Only the fields MuAPI documents are forwarded; anything else the browser
   sends is dropped rather than trusted. Exported so a test can hold the exact
   shape without standing up the whole worker. */
export function buildMuapiInput(body: any, shape: "images_list" | "image_url" = "images_list"): Record<string, unknown> {
  /* Only fields the endpoint's own validation named are forwarded. */
  const input: Record<string, unknown> = { prompt: String(body?.prompt || "").trim() };
  const images: string[] = [];
  if (typeof body?.first_frame_url === "string") images.push(body.first_frame_url);
  if (typeof body?.last_frame_url === "string") images.push(body.last_frame_url);
  if (Array.isArray(body?.images_list)) images.push(...body.images_list.filter((u: unknown) => typeof u === "string"));
  if (images.length) {
    if (shape === "images_list") input.images_list = images;
    else input.image_url = images[0];
  }
  return input;
}

export async function handleMuapi(request: Request, env: MuEnv, perUserKey: string | null): Promise<Response> {
  const url = new URL(request.url);
  const action = url.pathname.slice("/api/muapi/".length);
  const auth = await requirePrincipal(request, env as any);
  if (!auth.ok) return auth.response;
  const owner = segmentFor(auth.principal);

  if (action === "session" && request.method === "GET") {
    return j({ authenticated: true, enabled: !!perUserKey, provider: "MuAPI" });
  }

  if (action === "generate" && request.method === "POST") {
    if (!perUserKey) return j({ error: "Connect your own MuAPI key first. No shared key is used." }, 409);
    const body: any = await request.json().catch(() => ({}));
    const model = String(body.model || "");
    const route = MUAPI_ROUTES[model];
    if (!route) return j({ error: "This model is not wired to MuAPI." }, 400);
    const prompt = String(body.prompt || "").trim();
    if (!prompt) return j({ error: "Enter a prompt." }, 400);

    /* MuAPI takes model-specific parameters: each route declares its own shape,
       proven by that endpoint's live 422. */
    const input: Record<string, unknown> = buildMuapiInput(body, route.shape);
    if (typeof body.aspect_ratio === "string") input.aspect_ratio = body.aspect_ratio;
    if (body.resolution) input.resolution = body.resolution;
    if (body.duration) input.duration = body.duration;

    const response = await fetch(BASE + route.endpoint.replace("/api/v1", ""), {
      method: "POST",
      headers: { "x-api-key": perUserKey, "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(45000),
    });
    const payload: any = await response.json().catch(() => null);
    if (!response.ok || !payload) {
      return j({ error: safe(payload?.detail || payload?.message || "MuAPI did not accept the request.") }, 400);
    }
    const requestId = String(payload.request_id || payload.id || "");
    if (!requestId) return j({ error: "MuAPI returned no request id." }, 502);

    await env.MEDIA.put(
      jobKey(owner, requestId),
      JSON.stringify({ owner, requestId, model, endpoint: route.endpoint, kind: route.kind, prompt: prompt.slice(0, 5000), status: "processing", createdAt: Date.now() }),
      { httpMetadata: { contentType: "application/json" }, customMetadata: { owner } },
    );
    return j({ requestId: "muapi:" + requestId, status: "queued" });
  }

  if (action === "status" && request.method === "GET") {
    if (!perUserKey) return j({ error: "Connect your MuAPI key first." }, 409);
    const requestId = (url.searchParams.get("requestId") || "").replace(/^muapi:/, "");
    if (!/^[A-Za-z0-9_-]{4,120}$/.test(requestId)) return j({ error: "Invalid request id." }, 400);

    const record = await env.MEDIA.get(jobKey(owner, requestId));
    const stored: any = record ? await record.json().catch(() => null) : null;
    if (!stored) return j({ error: "Unknown request." }, 404);
    if (stored.status === "completed" && stored.key) {
      return j({ requestId: "muapi:" + requestId, status: "completed", ...(stored.kind === "video" ? { video: { url: url.origin + "/media/" + stored.key } } : { images: [{ url: url.origin + "/media/" + stored.key }] }) });
    }

    const response = await fetch(BASE + "/predictions/" + requestId + "/result", {
      headers: { "x-api-key": perUserKey },
      signal: AbortSignal.timeout(30000),
    });
    const body: any = await response.json().catch(() => null);
    const status = String(body?.status || "processing").toLowerCase();
    if (["failed", "error"].includes(status)) {
      stored.status = "failed";
      await env.MEDIA.put(jobKey(owner, requestId), JSON.stringify(stored), { httpMetadata: { contentType: "application/json" }, customMetadata: { owner } });
      return j({ requestId: "muapi:" + requestId, status: "failed", error: safe(body?.error || "The provider reported a failure.") });
    }
    const output = pickOutput(body);
    if (!output) return j({ requestId: "muapi:" + requestId, status: "running" });

    try {
      const mirrored = await mirror(output, stored.kind, env, owner);
      stored.status = "completed";
      stored.key = mirrored.key;
      await env.MEDIA.put(jobKey(owner, requestId), JSON.stringify(stored), { httpMetadata: { contentType: "application/json" }, customMetadata: { owner } });
      return j({ requestId: "muapi:" + requestId, status: "completed", ...(mirrored.kind === "video" ? { video: { url: url.origin + "/media/" + mirrored.key } } : { images: [{ url: url.origin + "/media/" + mirrored.key }] }) });
    } catch (error) {
      return j({ requestId: "muapi:" + requestId, status: "running", note: safe(error instanceof Error ? error.message : error) });
    }
  }

  return j({ error: "Unknown endpoint." }, 404);
}
