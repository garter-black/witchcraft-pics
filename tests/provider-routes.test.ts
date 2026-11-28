/* The provider dropdown and the MuAPI adapter must agree.

   The whole point of the route control is that what a visitor can select is what
   the server can submit. These assertions are the seam between the two: a route
   marked wired with no adapter entry would render a dead option, and an adapter
   entry with no route would be unreachable. Either way the site would be
   claiming something untrue, which is the exact failure Rio called out.
*/
import { test } from "node:test";
import assert from "node:assert/strict";

import { MODEL_ROUTES } from "../src/generation/catalog/routes.ts";
import { MUAPI_ROUTES } from "../worker/muapi.ts";
import { KIE_ROUTES } from "../worker/kie.ts";

test("every route marked wired has an adapter behind it", () => {
  for (const [modelId, options] of Object.entries(MODEL_ROUTES)) {
    for (const option of options) {
      if (!option.wired) continue;
      const adapter = option.key === "muapi" ? MUAPI_ROUTES[modelId] : option.key === "kie" ? KIE_ROUTES[modelId] : undefined;
      assert.ok(adapter, `${modelId} is offered on ${option.key} but ${option.key} has no adapter route`);
    }
  }
});

test("every MuAPI adapter route is reachable from the dropdown", () => {
  for (const modelId of Object.keys(MUAPI_ROUTES)) {
    const options = MODEL_ROUTES[modelId] ?? [];
    const offered = options.find((option) => option.key === "muapi");
    assert.ok(offered, `${modelId} has a MuAPI adapter but no MuAPI option in the picker`);
    assert.equal(offered.wired, true, `${modelId} has an adapter but is not offered as wired`);
  }
});

test("MuAPI endpoints are documented shapes, not invented paths", () => {
  for (const [modelId, route] of Object.entries(MUAPI_ROUTES)) {
    assert.match(route.endpoint, /^\/api\/v1\/[a-z0-9][a-z0-9\-\._]*$/, `${modelId} endpoint must be an /api/v1/* path`);
    assert.ok(route.kind === "image" || route.kind === "video", `${modelId} must declare image or video`);
  }
});

test("a provider that is listed but not wired is never silently substituted", () => {
  /* Kie must not be offered as an option anywhere it has no adapter, and the
     unwired MuAPI entry (if any remain) must be marked so the UI can refuse it
     out loud rather than pretend the choice does not exist. */
  for (const [modelId, options] of Object.entries(MODEL_ROUTES)) {
    for (const option of options) {
      if (option.key === "kie") {
        assert.ok(KIE_ROUTES[modelId], `${modelId} offers Kie without a Kie route`);
      }
      if (!option.wired) {
        const adapter = option.key === "muapi" ? MUAPI_ROUTES[modelId] : option.key === "kie" ? KIE_ROUTES[modelId] : undefined;
        assert.equal(adapter, undefined, `${modelId} is marked unwired on ${option.key} but an adapter exists — wire it or drop it`);
      }
    }
  }
});
