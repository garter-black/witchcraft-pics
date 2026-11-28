import { test } from "node:test";
import assert from "node:assert/strict";
import { DISTRICTS, STATIONS } from "../src/witchcraft/districts";
import {
  APPROACH,
  MASSING,
  MIN_HEADROOM,
  OCULUS_MIN_RADIUS,
  ROOF_STATION_MARGIN,
  STATION_RADIUS,
  ceilingAt,
  doorwayBearing,
  eyeAt,
  headroomAt,
  massingFor,
  onRing,
  resolveWalk,
  roofSpan,
} from "../src/witchcraft/massing";
import type { Walk } from "../src/witchcraft/massing";

/* WORLD SLICE 6 — ROOFS AND THE OCULUS GALLERY.

   Slices 3–5 built each district's terrace risers, solid enclosing wall with doorway, and walkable
   terrace ground, but left every interior roofless ("no roofs" in TODO 5). Slice 6 covers each
   district's station gallery with an annular roof from `oculusRadius` to `wallRadius` at
   `wallHeight`, leaving a central sky oculus around the mast and floating sculpture.

   These pure tests verify the geometry rules (`roofSpan`, `ceilingAt`, `headroomAt`) that
   `world.tsx` renders and publishes on `canvas.dataset.ceiling`. */

const STEP = 0.62;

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

test("every district has a distinct oculus and an annular roof covering the station circle", () => {
  const oculi = MASSING.map((m) => m.oculusRadius);
  assert.equal(new Set(oculi).size, MASSING.length, `duplicate oculus radii: ${oculi.join(",")}`);
  assert.equal(roofSpan("nosuchdistrict"), null);

  for (const d of DISTRICTS) {
    const m = massingFor(d.id)!;
    const span = roofSpan(d.id);
    assert.ok(span, `missing roofSpan for ${d.id}`);
    assert.equal(span.innerRadius, m.oculusRadius);
    assert.equal(span.outerRadius, m.wallRadius);
    assert.equal(span.height, m.wallHeight);
    assert.ok(
      span.innerRadius >= OCULUS_MIN_RADIUS,
      `${d.id} oculus ${span.innerRadius} intrudes on the central sculpture (< ${OCULUS_MIN_RADIUS})`,
    );
    assert.ok(
      span.innerRadius <= STATION_RADIUS - ROOF_STATION_MARGIN,
      `${d.id} oculus ${span.innerRadius} leaves station circle (${STATION_RADIUS}) exposed`,
    );
    assert.ok(span.outerRadius > STATION_RADIUS + ROOF_STATION_MARGIN);
  }
});

test("every model station stands under its district's gallery roof, while the oculus and approach stay open to the sky", () => {
  for (const s of STATIONS) {
    const d = DISTRICTS[s.district]!;
    const m = massingFor(d.id)!;
    assert.equal(
      ceilingAt({ x: s.x, z: s.z }),
      m.wallHeight,
      `station ${s.model.id} in ${d.id} is not under its district's ${m.wallHeight} roof`,
    );
  }

  for (const d of DISTRICTS) {
    const m = massingFor(d.id)!;
    const centre = { x: d.x, z: d.z };
    // Inside the central oculus (centre of the district) the sky is open.
    assert.equal(ceilingAt(centre), null, `${d.id} centre should be open under the oculus`);
    // Outside the doorway on the district's own threshold approach the sky is open.
    assert.equal(
      ceilingAt(onRing(centre, m.wallRadius + 3, doorwayBearing())),
      null,
      `${d.id} threshold approach should be open sky`,
    );
  }
});

test("every roofed point leaves at least MIN_HEADROOM above the visitor's eye on the terraces", () => {
  assert.equal(headroomAt({ x: 0, z: -48 }), null, "crossroads has no roof headroom");
  for (const d of DISTRICTS) {
    const m = massingFor(d.id)!;
    const centre = { x: d.x, z: d.z };
    assert.equal(headroomAt(centre), null, `${d.id} oculus centre is open sky`);

    for (let r = m.oculusRadius; r <= m.wallRadius; r += 0.5) {
      const p = onRing(centre, r, doorwayBearing());
      const hr = headroomAt(p);
      assert.ok(hr !== null, `${d.id} r=${r} should be sheltered`);
      assert.ok(
        Math.abs(hr - (m.wallHeight - eyeAt(p))) < 1e-9,
        `${d.id} r=${r} headroom mismatch`,
      );
      assert.ok(
        hr >= MIN_HEADROOM,
        `${d.id} r=${r} headroom ${hr.toFixed(2)} is below MIN_HEADROOM ${MIN_HEADROOM}`,
      );
    }
  }
});

test("walking through the doorway across any district passes sky -> near gallery roof -> oculus sky -> far gallery roof", () => {
  for (const d of DISTRICTS) {
    const m = massingFor(d.id)!;
    const centre = { x: d.x, z: d.z };
    const start = onRing(centre, m.wallRadius + 5, doorwayBearing());
    const far = onRing(centre, m.wallRadius + 20, doorwayBearing() + Math.PI);
    const path = walk(start, far, 400);

    const transitions: string[] = [];
    for (const p of path) {
      const c = ceilingAt(p);
      const label = c === null ? "sky" : `${c}`;
      if (transitions.length === 0 || transitions[transitions.length - 1] !== label) {
        transitions.push(label);
      }
    }
    assert.deepEqual(
      transitions,
      ["sky", `${m.wallHeight}`, "sky", `${m.wallHeight}`],
      `${d.id}: expected sky -> roof -> oculus sky -> far roof, got ${JSON.stringify(transitions)}`,
    );
  }
});
