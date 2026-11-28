import { test } from "node:test";
import assert from "node:assert/strict";
import { DISTRICTS } from "../src/witchcraft/districts";
import {
  APPROACH,
  MASSING,
  MASSING_BY_ID,
  STATION_RADIUS,
  TERRACE_CLEARANCE,
  entranceOf,
  massingFor,
  massingInCityOrder,
  skyline,
  solidFraction,
  wallArc,
} from "../src/witchcraft/massing";

/* WORLD SLICE 3 — verticality and interiors.
   The renderer builds every district from this data, so these assertions are the closest thing to
   looking at the city that a test can do: they pin the things that would silently make a district
   unenterable (a riser swallowing the stations), unreadable (one flat plinth again), or
   unreachable from the crossroads (a wall with no gap on the side you arrive from). */

test("every district in the city has a massing, and no massing is orphaned", () => {
  assert.equal(MASSING.length, DISTRICTS.length);
  assert.deepEqual(
    massingInCityOrder().map((m) => m.id),
    DISTRICTS.map((d) => d.id),
  );
  for (const d of DISTRICTS) assert.ok(massingFor(d.id), `no massing for ${d.id}`);
});

test("districts have verticality: every crown is far above the old flat 2-unit plinth", () => {
  for (const m of MASSING) {
    assert.ok(m.crown > 20, `${m.id} crown ${m.crown} is not a skyline`);
    assert.ok(m.wallHeight > 6, `${m.id} wall is only ${m.wallHeight}`);
  }
});

test("the skyline is distinct: no two districts crown at the same height", () => {
  const heights = MASSING.map((m) => m.crown);
  assert.equal(new Set(heights).size, heights.length, `duplicate crowns: ${heights.join(",")}`);
  assert.equal(
    new Set(MASSING.map((m) => skyline(m.id))).size,
    MASSING.length,
    "skyline() must also be unique per district",
  );
});

test("terrace risers are stepped outward-in and never bury a model station", () => {
  for (const m of MASSING) {
    assert.ok(m.risers.length >= 2, `${m.id} has no terrace`);
    let lastRadius = Infinity;
    let lastHeight = -Infinity;
    for (const r of m.risers) {
      assert.ok(r.radius < lastRadius, `${m.id} risers must tighten inward`);
      assert.ok(r.height > lastHeight, `${m.id} risers must rise as they tighten`);
      assert.ok(
        r.radius >= STATION_RADIUS + TERRACE_CLEARANCE,
        `${m.id} riser r=${r.radius} intrudes on the station circle (r=${STATION_RADIUS})`,
      );
      assert.ok(r.radius < m.wallRadius, `${m.id} riser r=${r.radius} escapes its own wall`);
      lastRadius = r.radius;
      lastHeight = r.height;
    }
  }
});

test("every district is enterable from the side you arrive on, and the wall leaves the door open", () => {
  const approachLength = Math.hypot(APPROACH.x, APPROACH.z);
  for (const d of DISTRICTS) {
    const { yaw, halfWidth } = entranceOf(d);
    assert.ok(halfWidth > 0 && halfWidth < Math.PI / 4, `${d.id} entrance is not a doorway`);
    // The doorway must face the arrival point the camera actually flies to (`travel()` uses
    // centre + APPROACH): the bearing has to agree with that offset to within a millionth.
    assert.ok(Math.abs(Math.sin(yaw) - APPROACH.x / approachLength) < 1e-9, `${d.id} doorway off-bearing in x`);
    assert.ok(Math.abs(Math.cos(yaw) - APPROACH.z / approachLength) < 1e-9, `${d.id} doorway off-bearing in z`);

    const arc = wallArc(d.id, d);
    // The gap is exactly the entrance: the gap's angular span is 2*halfWidth.
    const gap = Math.PI * 2 - arc.thetaLength;
    assert.ok(
      Math.abs(gap - 2 * halfWidth) < 1e-9,
      `${d.id} wall gap ${gap} does not match the entrance width ${2 * halfWidth}`,
    );
    assert.ok(
      Math.abs(((arc.thetaStart - (yaw + halfWidth)) % (Math.PI * 2))) < 1e-9,
      `${d.id} wall does not start past the entrance`,
    );
  }
});

test("neighbouring districts do not interpenetrate", () => {
  for (let i = 0; i < DISTRICTS.length; i++) {
    for (let j = i + 1; j < DISTRICTS.length; j++) {
      const a = DISTRICTS[i];
      const b = DISTRICTS[j];
      const gap = Math.hypot(a.x - b.x, a.z - b.z);
      const arms = MASSING_BY_ID.get(a.id)!.wallRadius + MASSING_BY_ID.get(b.id)!.wallRadius;
      assert.ok(gap > arms, `${a.id} and ${b.id} overlap: ${gap.toFixed(2)} < ${arms}`);
    }
  }
});

test("the entrance gap is a minority of the ring, so the wall still encloses", () => {
  for (const m of MASSING) {
    const solid = solidFraction(m.id);
    assert.ok(solid > 0.5, `${m.id} wall stands on only ${solid} of its ring`);
    assert.ok(solid < 1, `${m.id} wall has no entrance at all`);
  }
});
