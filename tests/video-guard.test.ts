/* A video-intent press must never silently become an image edit. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { videoIntentBlocked, videoIntentMessage } from "../src/generation/video-guard.ts";
import { getModel } from "../src/generation/catalog/index.ts";

const still = getModel("kie-seedream-5-flash");        // image model, no video role
const video = getModel("kie-seedance-2-mini");         // video model with a video role

const plane = (text: string, media: any = {}) => ({ model: still.id, prompt: { text }, media, settings: {} }) as any;

test("a @video reference on an image model is blocked", () => {
  assert.equal(videoIntentBlocked(still, plane("recreate @video1 in live action")), true);
});

test("attached video media on an image model is blocked", () => {
  assert.equal(videoIntentBlocked(still, plane("restyle", { video: [{ id: "1", url: "https://x/a.mp4", role: "video" }] })), true);
});

test("a plain image prompt on an image model is allowed", () => {
  assert.equal(videoIntentBlocked(still, plane("a portrait of a woman in a cafe")), false);
});

test("a video model is never blocked by the guard", () => {
  const p = { model: video.id, prompt: { text: "recreate @video1" }, media: { video: [{ id: "1", url: "https://x/a.mp4", role: "video" }] }, settings: {} } as any;
  assert.equal(videoIntentBlocked(video, p), false);
});

test("the message names the model and the way out", () => {
  const msg = videoIntentMessage(still);
  assert.match(msg, /takes no video input/);
  assert.match(msg, /Wan, Kling, Seedance/);
});
