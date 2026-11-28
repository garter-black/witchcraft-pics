import { test } from "node:test";
import assert from "node:assert/strict";
import { DISTRICTS } from "../src/witchcraft/districts";
import {
  APPROACH,
  EYE_HEIGHT,
  WALK_RADIUS,
  blendEye,
  doorwayBearing,
  eyeAt,
  groundHeightAt,
  massingFor,
  onRing,
  resolveWalk,
} from "../src/witchcraft/massing";
import type { Walk } from "../src/witchcraft/massing";

/* WORLD SLICE 5 — THE GROUND YOU STAND ON.

   Slice 4 made the wall solid, but the city had no ground: `Walk` was a point on one plane and the
   renderer held the camera at a fixed height, so a visitor walked onto a 2.8-unit terrace and
   stayed level, sunk to the waist in the riser. The ledger carried it as "riser/terrace collision
   is still open too — you can walk up a step".

   These tests drive the SAME pure functions the renderer uses — `groundHeightAt` for the surface
   and `blendEye` for the camera height in world.tsx:tick. They are pure, so the terrace profile and
   the climb can be checked every run instead of by looking at a screenshot. */

/** One animation frame of keyboard walking at the renderer's own speed (15 u/s, ~42 ms). */
const STEP = 0.62;
/** The renderer's frame step, in seconds (tick() bails under 42 ms). */
const DT = 0.042;

/** Walk from `from` toward `toward` one frame at a time, exactly as `tick()` does. */
function walk(from: Walk, toward: Walk, frames: number): Walk[] {
  const path: Walk[] = [from];
  let p = from;
  for (let i = 0; i < frames; i++) {
    const dx = toward.x - p.x;
    const dz = toward.z - p.z;
    const len = Math.hypot(dx, dz);
    if (len === 0) break;
    const stride = Math.min(STEP, len);
    p = resolveWalk(p, { x: p.x + (dx / len) * stride, z: p.z + (dz / len) * stride });
    path.push(p);
  }
  return path;
}

/** Distance from a point to the nearest OTHER district's centre. */
function otherDistrictDistance(d: { id: string }, p: Walk): number {
  let nearest = Infinity;
  for (const o of DISTRICTS) {
    if (o.id === d.id) continue;
    nearest = Math.min(nearest, Math.hypot(p.x - o.x, p.z - o.z));
  }
  return nearest;
}

test("the plinth is flat ground: no terrace, no height", () => {
  // The crossroads, the plaza and the world's approaches are plain plinth.
  assert.equal(groundHeightAt({ x: 0, z: -48 }), 0);
  assert.equal(groundHeightAt({ x: 12, z: 22 }), 0);
  // Two units outside every district's outermost riser is still flat.
  for (const d of DISTRICTS) {
    const m = massingFor(d.id)!;
    assert.equal(groundHeightAt(onRing({ x: d.x, z: d.z }, m.risers[0].radius + 2, 0)), 0, d.id);
  }
});

test("every terrace is a surface you stand on, at the height the massing declares", () => {
  for (const d of DISTRICTS) {
    const m = massingFor(d.id)!;
    const centre = { x: d.x, z: d.z };
    const top = Math.max(...m.risers.map((r) => r.height));
    assert.equal(groundHeightAt(centre), top, `${d.id}: the centre is not the top terrace`);
    // Between the two risers you stand on the LOWER terrace, not the top one.
    const outer = m.risers[0];
    const inner = m.risers[1];
    const between = onRing(centre, (outer.radius + inner.radius) / 2, doorwayBearing());
    assert.equal(groundHeightAt(between), outer.height, `${d.id}: the middle terrace is wrong`);
    // One unit outside the outermost riser the surface drops back to the plinth: it is a face.
    assert.equal(groundHeightAt(onRing(centre, outer.radius + 1, doorwayBearing())), 0, d.id);
  }
});

test("the terraces rise as a stair as you walk inward, until you stand on the top", () => {
  for (const d of DISTRICTS) {
    const m = massingFor(d.id)!;
    const centre = { x: d.x, z: d.z };
    const start = onRing(centre, m.wallRadius + 6, doorwayBearing());
    const path = walk(start, centre, 400);
    const end = path[path.length - 1];
    const top = Math.max(...m.risers.map((r) => r.height));
    assert.ok(
      Math.abs(groundHeightAt(end) - top) < 1e-9,
      `${d.id}: the walk ended at height ${groundHeightAt(end)}, expected ${top}`,
    );
    // Ladder the ground passes through: plinth, then each riser's height, never out of order and
    // never down. (Checked on the district's own profile, so a neighbouring district's terraces
    // crossing the same ground cannot be mistaken for a dip.)
    const seen: number[] = [];
    for (const p of path) {
      if (otherDistrictDistance(d, p) < 21) continue;
      const h = groundHeightAt(p);
      if (seen.length === 0 || seen[seen.length - 1] !== h) seen.push(h);
    }
    const expected = [0, ...m.risers.map((r) => r.height)];
    assert.deepEqual(seen, expected, `${d.id}: climbed ${JSON.stringify(seen)} not ${JSON.stringify(expected)}`);
  }
});

test("the eye climbs a riser over a few frames instead of popping through the stone", () => {
  // The steepest riser in the city, climbed at the renderer's own frame step.
  const tallest = Math.max(...DISTRICTS.map((d) => Math.max(...massingFor(d.id)!.risers.map((r) => r.height))));
  let eye = EYE_HEIGHT;
  const target = EYE_HEIGHT + tallest;
  let worst = 0;
  let frames = 0;
  while (Math.abs(target - eye) > 0.01 && frames < 120) {
    const next = blendEye(eye, target, DT);
    worst = Math.max(worst, next - eye);
    eye = next;
    frames++;
  }
  assert.ok(Math.abs(target - eye) <= 0.01, `the eye settled at ${eye}, terrace is ${target}`);
  assert.ok(frames <= 30, `the climb took ${frames} frames`);
  assert.ok(worst <= tallest / 2, `one frame lifted the eye ${worst.toFixed(2)} of ${tallest}`);
});

test("the eye never overshoots the ground it is climbing toward, in either direction", () => {
  for (const [from, to] of [
    [EYE_HEIGHT, EYE_HEIGHT + 2.8],
    [EYE_HEIGHT + 2.8, EYE_HEIGHT],
    [EYE_HEIGHT, EYE_HEIGHT],
  ]) {
    let eye = from;
    for (let i = 0; i < 20; i++) {
      const next = blendEye(eye, to, DT);
      assert.ok(
        Math.abs(to - next) <= Math.abs(to - eye) + 1e-12,
        `frame ${i} overshot: ${eye} -> ${next} toward ${to}`,
      );
      eye = next;
    }
  }
});

test("the eye stays one EYE_HEIGHT above whatever ground is under it", () => {
  for (const d of DISTRICTS) {
    for (let ring = 0; ring <= 26; ring += 1) {
      for (let k = 0; k < 8; k++) {
        const p = onRing({ x: d.x, z: d.z }, ring, doorwayBearing() + (k * Math.PI) / 4);
        assert.ok(Math.abs(eyeAt(p) - groundHeightAt(p) - EYE_HEIGHT) < 1e-9, `${d.id} r=${ring}`);
      }
    }
  }
});

test("the wall still stops you, and stopping at stone does not lift the eye onto it", () => {
  for (const d of DISTRICTS) {
    const m = massingFor(d.id)!;
    const centre = { x: d.x, z: d.z };
    // Approach the wall from outside on the side opposite the doorway.
    const start = onRing(centre, m.wallRadius + 6, doorwayBearing() + Math.PI);
    const path = walk(start, centre, 400);
    const end = path[path.length - 1];
    const dEnd = Math.hypot(end.x - centre.x, end.z - centre.z);
    assert.ok(dEnd >= m.wallRadius + WALK_RADIUS - 0.2, `${d.id}: stepped through the wall`);
    // Stopped outside the outermost riser, so still on the plinth, not standing on stone.
    assert.equal(groundHeightAt(end), 0, `${d.id}: the eye climbed stone it did not walk over`);
  }
});

test("the walker arrives from APPROACH, which is why the stairs are on that side", () => {
  // Guards the slice-3 convention the risers and the doorway are laid out against.
  assert.equal(doorwayBearing(), Math.atan2(APPROACH.x, APPROACH.z));
});
