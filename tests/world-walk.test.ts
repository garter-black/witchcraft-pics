import { test } from "node:test";
import assert from "node:assert/strict";
import { DISTRICTS } from "../src/witchcraft/districts";
import {
  APPROACH,
  WALK_RADIUS,
  doorwayBearing,
  isStandingWall,
  massingFor,
  onRing,
  resolveWalk,
} from "../src/witchcraft/massing";
import type { Walk } from "../src/witchcraft/massing";

/* WORLD SLICE 4 — the wall is solid, the doorway is not.

   Slice 3 drew an enclosing wall with an entrance gap, but walking ignored it: `tick()` only
   clamped the camera to the outer bounds of the map, so every district could be entered by
   strolling through stone. These tests drive the SAME function the renderer uses
   (`resolveWalk`, applied to each keyboard step in world.tsx) and assert the two behaviours that
   make a doorway a doorway: a standing arc stops you, the gap lets you through, and it works in
   both directions.

   They are pure — no GPU, no browser — which is the point: the rule lives in data-space so it can
   be checked every run rather than by looking at a screenshot. */

/** One animation frame of keyboard walking at the renderer's own speed (15 u/s, ~42 ms). */
const STEP = 0.62;

/** Walk from `from` toward `toward` one frame at a time, exactly as `tick()` does. */
function walk(from: Walk, toward: Walk, frames: number): Walk {
  let p = from;
  for (let i = 0; i < frames; i++) {
    const dx = toward.x - p.x;
    const dz = toward.z - p.z;
    const len = Math.hypot(dx, dz);
    if (len === 0) break;
    const stride = Math.min(STEP, len);
    p = resolveWalk(p, { x: p.x + (dx / len) * stride, z: p.z + (dz / len) * stride });
  }
  return p;
}

const dist = (a: Walk, b: Walk) => Math.hypot(a.x - b.x, a.z - b.z);

test("a standing wall stops the camera: you cannot walk into a district through stone", () => {
  for (const d of DISTRICTS) {
    const m = massingFor(d.id)!;
    const centre = { x: d.x, z: d.z };
    // Start outside, on the side opposite the doorway, and walk straight at the centre.
    const start = onRing(centre, m.wallRadius + 3, doorwayBearing() + Math.PI);
    const end = walk(start, centre, 400);
    assert.ok(
      dist(end, centre) >= m.wallRadius + WALK_RADIUS - 0.2,
      `${d.id}: walked to ${dist(end, centre).toFixed(2)} from centre, inside the ${m.wallRadius} wall`,
    );
  }
});

test("the doorway admits you: walking in through the gap reaches the interior", () => {
  for (const d of DISTRICTS) {
    const m = massingFor(d.id)!;
    const centre = { x: d.x, z: d.z };
    const start = onRing(centre, m.wallRadius + 3, doorwayBearing());
    const end = walk(start, centre, 400);
    assert.ok(
      dist(end, centre) < m.wallRadius - WALK_RADIUS,
      `${d.id}: doorway blocked, stuck at ${dist(end, centre).toFixed(2)} from centre`,
    );
  }
});

test("leaving through a standing wall is blocked too (the rule is not one-directional)", () => {
  for (const d of DISTRICTS) {
    const m = massingFor(d.id)!;
    const centre = { x: d.x, z: d.z };
    const inside = onRing(centre, m.wallRadius - 2, doorwayBearing() + Math.PI);
    const outside = onRing(centre, m.wallRadius + 20, doorwayBearing() + Math.PI);
    const end = walk(inside, outside, 400);
    assert.ok(
      dist(end, centre) <= m.wallRadius - WALK_RADIUS + 0.2,
      `${d.id}: escaped through the wall to ${dist(end, centre).toFixed(2)} from centre`,
    );
  }
});

test("leaving through the doorway works: the interior is not a prison", () => {
  for (const d of DISTRICTS) {
    const m = massingFor(d.id)!;
    const centre = { x: d.x, z: d.z };
    const end = walk(centre, onRing(centre, m.wallRadius + 20, doorwayBearing()), 400);
    assert.ok(
      dist(end, centre) > m.wallRadius + 1,
      `${d.id}: could not leave through the doorway, stuck at ${dist(end, centre).toFixed(2)}`,
    );
  }
});

test("a step that touches no district is returned untouched", () => {
  const from = { x: -120, z: -200 };
  const to = { x: -119.4, z: -199.5 };
  assert.deepEqual(resolveWalk(from, to), to);
});

test("isStandingWall agrees with the entrance geometry it claims to read", () => {
  const door = doorwayBearing();
  for (const d of DISTRICTS) {
    assert.equal(isStandingWall(d.id, door), false, `${d.id}: the doorway reads as wall`);
    assert.equal(isStandingWall(d.id, door + Math.PI), true, `${d.id}: the far wall reads as open`);
  }
});

test("the doorway faces the way the camera arrives, so travel + walk is coherent", () => {
  const approachBearing = Math.atan2(APPROACH.x, APPROACH.z);
  assert.ok(Math.abs(approachBearing - doorwayBearing()) < 1e-9);
});
