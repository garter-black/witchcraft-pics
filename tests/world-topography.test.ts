import { test } from "node:test";
import assert from "node:assert/strict";
import { DISTRICTS, STATIONS } from "../src/witchcraft/districts";
import { NPCS } from "../src/witchcraft/lore";
import { npcPose } from "../src/witchcraft/world-life";
import {
  BASIN_CLEARANCE,
  CAUSEWAY_HALF_WIDTH,
  CAUSEWAY_OUTER_RADIUS,
  CAUSEWAYS,
  EYE_HEIGHT,
  GEOGRAPHY_BASINS,
  MASSING,
  PLINTH_RADIUS,
  WALK_RADIUS,
  basinAt,
  causewayFor,
  districtElevation,
  doorwayBearing,
  groundHeightAt,
  massingFor,
  onRing,
  resolveWalk,
  topographyAt,
  worldCeilingAt,
  worldEyeAt,
  worldSkyline,
  worldSurfaceAt,
} from "../src/witchcraft/massing";
import type { Walk } from "../src/witchcraft/massing";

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

test("the six districts no longer sit on one plane: every district has a distinct plateau elevation rising into Aphelion", () => {
  assert.equal(districtElevation("nosuchdistrict"), null);
  const elevations = MASSING.map((m) => m.elevation);
  assert.equal(
    new Set(elevations).size,
    MASSING.length,
    `duplicate district elevations: ${elevations.join(",")}`,
  );
  // Anima sits at the threshold datum (0) and the five deeper districts rise monotonically with depth (-z).
  assert.equal(districtElevation("anima"), 0);
  let prev = -Infinity;
  for (const d of DISTRICTS) {
    const elev = districtElevation(d.id);
    assert.notEqual(elev, null);
    assert.ok(elev! > prev, `${d.id} elevation ${elev} must exceed previous tier ${prev}`);
    assert.equal(topographyAt({ x: d.x, z: d.z }), elev, `${d.id} centre plateau elevation`);
    prev = elev!;
  }
  // World skyline (elevation + local crown) is also unique across all six districts.
  assert.equal(new Set(DISTRICTS.map((d) => worldSkyline(d.id))).size, DISTRICTS.length);
});

test("every district has an approach causeway along doorwayBearing() that ramps smoothly from the city floor to its plateau", () => {
  assert.equal(causewayFor("nosuchdistrict"), null);
  assert.equal(CAUSEWAYS.length, DISTRICTS.length);

  for (const d of DISTRICTS) {
    const m = massingFor(d.id)!;
    const cw = causewayFor(d.id);
    assert.ok(cw, `missing causewayFor(${d.id})`);
    assert.equal(cw.bearing, doorwayBearing());
    assert.equal(cw.halfWidth, CAUSEWAY_HALF_WIDTH);
    assert.equal(cw.startElevation, 0);
    assert.equal(cw.endElevation, m.elevation);
    assert.ok(Math.abs(cw.length - (CAUSEWAY_OUTER_RADIUS - PLINTH_RADIUS)) < 1e-9);

    // Sample along the causeway centreline from city floor (r = 34) to plinth (r = 21).
    let lastH = -1e-9;
    for (let r = CAUSEWAY_OUTER_RADIUS + 0.6; r >= PLINTH_RADIUS - 0.4; r -= 0.4) {
      const p = onRing(d, r, doorwayBearing());
      const h = topographyAt(p);
      assert.ok(h >= lastH - 1e-9, `${d.id} causeway dipped at r=${r}: ${lastH} -> ${h}`);
      assert.ok(h >= 0 && h <= m.elevation + 1e-9, `${d.id} causeway out of bounds at r=${r}: ${h}`);
      lastH = h;
    }
    assert.equal(topographyAt(onRing(d, CAUSEWAY_OUTER_RADIUS + 0.6, doorwayBearing())), 0);
    assert.equal(topographyAt(onRing(d, PLINTH_RADIUS - 0.4, doorwayBearing())), m.elevation);
  }
});

test("walking into an elevated district climbs the causeway onto the plateau and then steps up its terrace risers to the rotunda", () => {
  for (const d of DISTRICTS) {
    const m = massingFor(d.id)!;
    const centre = { x: d.x, z: d.z };
    const start = onRing(centre, CAUSEWAY_OUTER_RADIUS + 0.6, doorwayBearing());
    const path = walk(start, centre, 450);
    const end = path[path.length - 1]!;
    const topRiser = Math.max(...m.risers.map((r) => r.height));

    assert.equal(worldSurfaceAt(start), 0, `${d.id}: approach starts on city floor (0)`);
    assert.ok(
      Math.abs(worldSurfaceAt(end) - (m.elevation + topRiser)) < 1e-9,
      `${d.id}: walk ended at worldSurfaceAt=${worldSurfaceAt(end)}, expected ${m.elevation + topRiser}`,
    );

    // Every step inward along the causeway and terraces is monotonically non-decreasing.
    let prevY = -1e-9;
    let sawRampMid = m.elevation === 0;
    for (const p of path) {
      const y = worldSurfaceAt(p);
      assert.ok(y >= prevY - 1e-9, `${d.id}: surface dropped from ${prevY} to ${y}`);
      if (y > 0.1 && y < m.elevation - 0.1) sawRampMid = true;
      prevY = y;
    }
    assert.ok(sawRampMid, `${d.id}: walk must sample the sloped causeway ramp between 0 and ${m.elevation}`);
  }
});

test("worldEyeAt and worldCeilingAt include the district's plateau elevation while preserving district-local groundHeightAt", () => {
  for (const s of STATIONS) {
    const d = DISTRICTS[s.district]!;
    const m = massingFor(d.id)!;
    const p = { x: s.x, z: s.z };
    assert.equal(worldSurfaceAt(p), m.elevation + groundHeightAt(p));
    assert.equal(worldEyeAt(p), m.elevation + groundHeightAt(p) + EYE_HEIGHT);
    assert.equal(worldCeilingAt(p), m.elevation + m.wallHeight);
  }
  for (const d of DISTRICTS) {
    assert.equal(worldCeilingAt({ x: d.x, z: d.z }), null, `${d.id} central oculus remains open to the sky`);
  }
});

test("sunken obsidian basins block direct walks at BASIN_CLEARANCE while keeping all districts and resident patrols clear", () => {
  assert.ok(GEOGRAPHY_BASINS.length >= 4);
  for (const b of GEOGRAPHY_BASINS) {
    assert.equal(basinAt({ x: b.x, z: b.z })?.id, b.id);
    assert.equal(basinAt({ x: b.x + b.radius + 1, z: b.z }), null);

    // Every basin stays outside every district's causeway outer radius.
    for (const d of DISTRICTS) {
      const dist = Math.hypot(b.x - d.x, b.z - d.z);
      assert.ok(
        dist >= CAUSEWAY_OUTER_RADIUS + b.radius,
        `basin ${b.id} intrudes on ${d.id} approach (${dist.toFixed(2)})`,
      );
    }

    // Walking straight toward the basin centre stops at the basin rim (b.radius + BASIN_CLEARANCE).
    const start = { x: b.x, z: b.z + b.radius + 5 };
    const path = walk(start, { x: b.x, z: b.z }, 120);
    const end = path[path.length - 1]!;
    const dEnd = Math.hypot(end.x - b.x, end.z - b.z);
    assert.ok(
      dEnd >= b.radius + BASIN_CLEARANCE - 0.05 && dEnd <= b.radius + BASIN_CLEARANCE + 0.25,
      `walker into ${b.id} stopped at r=${dEnd.toFixed(2)}, expected ~${(b.radius + BASIN_CLEARANCE).toFixed(2)}`,
    );
    assert.equal(basinAt(end), null, `walker must not enter sunken basin ${b.id}`);
  }
});

test("resident patrol paths have geography behind their shape: every loop skirts walls and basins while straight chords are blocked", () => {
  for (const npc of NPCS) {
    // 1) Every sampled point along the resident's patrol stays outside every sunken basin.
    for (let t = 0; t < 300; t += 0.5) {
      const pose = npcPose(npc, t);
      assert.equal(basinAt(pose), null, `${npc.id} stepped into a sunken basin at t=${t}`);
      for (const b of GEOGRAPHY_BASINS) {
        assert.ok(
          Math.hypot(pose.x - b.x, pose.z - b.z) >= b.radius + WALK_RADIUS,
          `${npc.id} too close to basin ${b.id}`,
        );
      }
    }
    // 2) For every 4-point diamond patrol, the straight chord between opposite waypoints (0 -> 2)
    //    passes straight through the district's walled interior (or Anima's plateau for Wren),
    //    proving the patrol bends around real 3D geography rather than cutting across empty floor.
    if (npc.path.length >= 4) {
      const p0 = npc.path[0]!;
      const p2 = npc.path[2]!;
      const mid = { x: (p0.x + p2.x) / 2, z: (p0.z + p2.z) / 2 };
      const blockedByDistrict = DISTRICTS.some((d) => {
        const m = massingFor(d.id)!;
        return Math.hypot(mid.x - d.x, mid.z - d.z) < m.wallRadius;
      });
      assert.ok(
        blockedByDistrict,
        `${npc.id} diagonal midpoint (${mid.x},${mid.z}) should be obstructed by a district massing`,
      );
    }
  }
});
