/* The MuAPI adapter's decision points, asserted directly.

   These cover the three ways this class of adapter fails silently: a provider
   URL the parser does not recognise (so a finished render never lands), a
   payload that forwards fields the provider never documented, and an output
   shape with several variants that must all resolve to one URL.
*/
import { test } from "node:test";
import assert from "node:assert/strict";

import { buildMuapiInput, pickOutput, MUAPI_ROUTES } from "../worker/muapi.ts";

test("only fields the live API demands are forwarded", () => {
  const input = buildMuapiInput({
    prompt: "  a gem  ",
    aspect_ratio: "9:16",
    resolution: "720p",
    duration: 5,
    first_frame_url: "https://x/first.png",
    video_url: "https://x/src.mp4",
    /* junk that must never reach the provider */
    nsfw_checker: true,
    admin: true,
    key: "leak",
  });
  /* The live 422 named prompt + images_list only, so those are the only two
     that may appear. */
  assert.deepEqual(input, {
    prompt: "a gem",
    images_list: ["https://x/first.png"],
  });
  assert.equal("nsfw_checker" in input, false);
  assert.equal("key" in input, false);
});

test("a missing prompt stays empty so the handler can refuse it", () => {
  assert.equal(buildMuapiInput({}).prompt, "");
  assert.equal(buildMuapiInput(undefined).prompt, "");
});

test("every documented result shape resolves to one https URL", () => {
  assert.equal(pickOutput({ output: "https://a/1.mp4" }), "https://a/1.mp4");
  assert.equal(pickOutput({ outputs: ["https://a/2.mp4"] }), "https://a/2.mp4");
  assert.equal(pickOutput({ url: "https://a/3.mp4" }), "https://a/3.mp4");
  assert.equal(pickOutput({ data: { url: "https://a/4.mp4" } }), undefined, "nested data is not silently trusted");
  assert.equal(pickOutput({ outputs: ["http://insecure/1.mp4"] }), undefined, "plain http is refused");
  assert.equal(pickOutput({ status: "processing" }), undefined);
});

test("the wired route is the documented seedance endpoint", () => {
  assert.equal(MUAPI_ROUTES["kie-seedance-2-mini"].endpoint, "/api/v1/seedance-2-image-to-video");
  assert.equal(MUAPI_ROUTES["kie-seedance-2-mini"].kind, "video");
});
