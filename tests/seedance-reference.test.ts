/* Seedance 2.0 Mini with BOTH a reference image and a source video.

   Rio's requirement, asserted at the payload level: mode r2v must send
   reference_image_urls AND reference_video_urls together, must NOT send
   first_frame_url/last_frame_url (the provider forbids mixing frames with
   references), and must keep the NSFW checker off.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { prepareTask } from "../worker/kie.ts";

const ORIGIN = "https://witchcraft.pics";
const SUBJECT = "p_" + "0".repeat(32);

/** Minimal R2 stub: every requested key exists, and every upload record reports
    the kind the uploader stored. */
function fakeEnv() {
  /* Mirrors the real upload record: kie/uploads/<subject>/<id>.json holds
     { owner, providerUrl, kind }. Keying off the object path keeps the stub
     honest about which file the worker asked for. */
  return {
    MEDIA: {
      get: async (k: string) => {
        if (!k.endsWith(".json")) return { arrayBuffer: async () => new ArrayBuffer(8) };
        const isVideo = k.includes(".mp4") || k.includes("2222");
        return {
          json: async () => ({
            owner: SUBJECT,
            kind: isVideo ? "video" : "image",
            providerUrl: isVideo ? "https://kie.test/ref-video.mp4" : "https://kie.test/ref-image.png",
          }),
        };
      },
      put: async () => undefined,
      list: async () => ({ objects: [] }),
    },
  } as any;
}

const IMAGE = `${ORIGIN}/media/${SUBJECT}/11111111-1111-1111-1111-111111111111.png`;
const VIDEO = `${ORIGIN}/media/${SUBJECT}/22222222-2222-2222-2222-222222222222.mp4`;

test("r2v sends the reference image AND the source video together", async () => {
  const payload: any = await prepareTask(
    { mode: "video", model: "kie-seedance-2-mini", prompt: "replace the subject", video_mode: "r2v",
      duration: "5", resolution: "480p", aspect_ratio: "16:9", image_urls: [IMAGE, VIDEO] },
    fakeEnv(), ORIGIN, SUBJECT, "kie-key",
  );
  assert.equal(payload.model, "bytedance/seedance-2-mini");
  assert.deepEqual(payload.input.reference_image_urls, ["https://kie.test/ref-image.png"], "the still must ride as a reference image");
  assert.deepEqual(payload.input.reference_video_urls, ["https://kie.test/ref-video.mp4"], "the source video must ride as a reference video");
  assert.equal("first_frame_url" in payload.input, false, "frames must not be mixed with references");
  assert.equal("last_frame_url" in payload.input, false);
  assert.equal("image_urls" in payload.input, false, "Kie has no image_urls field");
  assert.equal(payload.input.nsfw_checker, false, "the filter must be off");
});

test("i2v still uses the frame field, not the reference field", async () => {
  const payload: any = await prepareTask(
    { mode: "video", model: "kie-seedance-2-mini", prompt: "animate", video_mode: "i2v",
      duration: "5", resolution: "480p", aspect_ratio: "16:9", image_urls: [IMAGE] },
    fakeEnv(), ORIGIN, SUBJECT, "kie-key",
  );
  assert.deepEqual(payload.input.first_frame_url, "https://kie.test/ref-image.png");
  assert.equal("reference_image_urls" in payload.input, false);
});

test("attach-first: a stale t2v dial does not silently drop the media", async () => {
  const payload: any = await prepareTask(
    { mode: "video", model: "kie-seedance-2-mini", prompt: "swap the subject", video_mode: "t2v",
      duration: "5", resolution: "480p", aspect_ratio: "16:9", image_urls: [IMAGE, VIDEO] },
    fakeEnv(), ORIGIN, SUBJECT, "kie-key",
  );
  assert.deepEqual(payload.input.reference_video_urls, ["https://kie.test/ref-video.mp4"], "the video must not be dropped");
  assert.deepEqual(payload.input.reference_image_urls, ["https://kie.test/ref-image.png"], "the image must not be dropped");
});

test("Wan 2.6 Flash forwards the audio flag, because it doubles the price", async () => {
  const off: any = await prepareTask(
    { mode: "video", model: "kie-wan-2-6-flash-v2v", prompt: "restyle", video_mode: "v2v",
      duration: "5", resolution: "720p", aspect_ratio: "16:9", sound: false, image_urls: [VIDEO] },
    fakeEnv(), ORIGIN, SUBJECT, "kie-key",
  );
  assert.equal(off.model, "wan/2-6-flash-video-to-video");
  assert.equal(off.input.audio, false, "audio off is the cheap tier and must be explicit");
  assert.deepEqual(off.input.video_urls, ["https://kie.test/ref-video.mp4"]);

  const on: any = await prepareTask(
    { mode: "video", model: "kie-wan-2-6-flash-v2v", prompt: "restyle", video_mode: "v2v",
      duration: "5", resolution: "720p", aspect_ratio: "16:9", sound: true, image_urls: [VIDEO] },
    fakeEnv(), ORIGIN, SUBJECT, "kie-key",
  );
  assert.equal(on.input.audio, true, "audio on must be what doubles the cost");
});

test("Wan 2.6 Flash v2v carries up to THREE source videos, string duration, no aspect_ratio, and strips stray images", async () => {
  const payload: any = await prepareTask(
    { mode: "video", model: "kie-wan-2-6-flash-v2v", prompt: "restyle both", video_mode: "v2v",
      duration: "10", resolution: "1080p", aspect_ratio: "16:9", sound: false,
      image_urls: [IMAGE, VIDEO, VIDEO] },
    fakeEnv(), ORIGIN, SUBJECT, "kie-key",
  );
  assert.equal(payload.model, "wan/2-6-flash-video-to-video");
  assert.equal(payload.input.resolution, "1080p", "Wan 2.6 Flash takes lowercase resolutions");
  assert.equal(payload.input.duration, "10", "Wan 2.6 Flash requires string duration");
  assert.equal("aspect_ratio" in payload.input, false, "Wan 2.6 Flash has no aspect_ratio field");
  assert.equal("image_urls" in payload.input, false, "Wan 2.6 Flash v2v has no image_urls field");
  assert.deepEqual(payload.input.video_urls, ["https://kie.test/ref-video.mp4", "https://kie.test/ref-video.mp4"]);
  assert.equal(payload.input.nsfw_checker, false);
});

test("a video model reads the VIDEO media store even if the surface flag says image", async () => {
  const { assemblePlaneFor } = await import("../src/generation/plane.ts");
  const { useActive } = await import("../src/generation/stores/active.ts");
  const { useVideoMedia } = await import("../src/generation/stores/media.ts");
  const { useVideoPrompt } = await import("../src/generation/stores/prompt.ts");
  // Simulate the drift: surface flag is 'image' while a video model is selected.
  useActive.setState({ surface: "image", model: "kie-seedance-2-mini" } as any);
  useVideoPrompt.getState().setText("make @video1 photoreal");
  useVideoMedia.getState().add({ id: "v1", url: "https://witchcraft.pics/media/p_00000000000000000000000000000000/22222222-2222-2222-2222-222222222222.mp4", role: "video" });
  const plane = assemblePlaneFor("kie-seedance-2-mini");
  assert.equal(plane.model, "kie-seedance-2-mini");
  assert.equal(plane.media.video?.length, 1, "the attached video must travel with the plane");
  assert.equal(plane.prompt.text, "make @video1 photoreal", "and so must the video prompt");
});

test("Wan 2.6 Flash i2v and v2v never fall through to Seedream 5 Flash (submitGeneration + prepareTask)", async () => {
  const { submitGeneration } = await import("../src/generation/actions.ts");
  const { resolveRoute, catalogIdForProviderModel } = await import("../src/generation/catalog/routes.ts");
  assert.equal(resolveRoute("kie-wan-2-6-flash-i2v")?.providerModel, "wan/2-6-flash-image-to-video");
  assert.equal(resolveRoute("kie-wan-2-6-flash-v2v")?.providerModel, "wan/2-6-flash-video-to-video");
  assert.equal(catalogIdForProviderModel("wan/2-6-flash-image-to-video"), "kie-wan-2-6-flash-i2v");
  assert.equal(catalogIdForProviderModel("wan/2-6-flash-video-to-video"), "kie-wan-2-6-flash-v2v");

  const submittedBodies: any[] = [];
  const prevFetch = globalThis.fetch;
  globalThis.fetch = (async (_url: any, init?: RequestInit) => {
    submittedBodies.push(JSON.parse(String(init?.body || "{}")));
    return new Response(JSON.stringify({ taskId: "task_wan26_1", status: "running" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  try {
    await submitGeneration({
      model: "kie-wan-2-6-flash-i2v",
      prompt: { text: "animate portrait" },
      media: { start: [{ id: "i1", url: IMAGE, role: "start" }] },
      settings: { aspectRatio: "16:9", resolution: "720p", duration: "5", sound: false },
    } as any);
    await submitGeneration({
      model: "kie-wan-2-6-flash-v2v",
      prompt: { text: "restyle clip" },
      media: {
        video: [{ id: "v1", url: VIDEO, role: "video" }],
        reference: [{ id: "r1", url: IMAGE, role: "reference" }],
      },
      settings: { aspectRatio: "16:9", resolution: "720p", duration: "5", sound: true },
    } as any);
  } finally {
    globalThis.fetch = prevFetch;
  }

  assert.equal(submittedBodies.length, 2);
  assert.equal(submittedBodies[0].mode, "video", "kie-wan-2-6-flash-i2v must submit mode=video, never edit/image");
  assert.equal(submittedBodies[0].route_key, "kie");
  assert.deepEqual(submittedBodies[0].image_urls, [IMAGE]);
  const i2vPayload: any = await prepareTask(submittedBodies[0], fakeEnv(), ORIGIN, SUBJECT, "kie-key");
  assert.equal(i2vPayload.model, "wan/2-6-flash-image-to-video");
  assert.equal(i2vPayload.input.duration, "5", "Wan 2.6 Flash i2v requires string duration");
  assert.equal("aspect_ratio" in i2vPayload.input, false, "Wan 2.6 Flash i2v has no aspect_ratio field");
  assert.deepEqual(i2vPayload.input.image_urls, ["https://kie.test/ref-image.png"], "Wan 2.6 Flash i2v requires image_urls as an array");

  assert.equal(submittedBodies[1].mode, "video", "kie-wan-2-6-flash-v2v must submit mode=video, never edit/image");
  assert.equal(submittedBodies[1].route_key, "kie");
  assert.deepEqual(submittedBodies[1].image_urls, [IMAGE, VIDEO], "attached source video must be forwarded by submitGeneration");
  const v2vPayload: any = await prepareTask(submittedBodies[1], fakeEnv(), ORIGIN, SUBJECT, "kie-key");
  assert.equal(v2vPayload.model, "wan/2-6-flash-video-to-video");
  assert.equal(v2vPayload.input.duration, "5", "Wan 2.6 Flash v2v requires string duration");
  assert.equal("aspect_ratio" in v2vPayload.input, false, "Wan 2.6 Flash v2v has no aspect_ratio field");
  assert.deepEqual(v2vPayload.input.video_urls, ["https://kie.test/ref-video.mp4"]);
  assert.equal("image_urls" in v2vPayload.input, false, "Wan 2.6 Flash v2v must not send image_urls");
  // Even if an unrefreshed browser tab sends mode:"edit" or mode:"image" with a Wan 2.6 Flash model id:
  const staleTabI2V: any = await prepareTask(
    { ...submittedBodies[0], mode: "edit" },
    fakeEnv(), ORIGIN, SUBJECT, "kie-key",
  );
  assert.equal(staleTabI2V.model, "wan/2-6-flash-image-to-video", "worker must never fall through to seedream/5-flash-* when a video model id is supplied");
});
