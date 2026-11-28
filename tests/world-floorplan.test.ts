import { test } from "node:test";
import assert from "node:assert/strict";
import { DISTRICTS, STATIONS } from "../src/witchcraft/districts";
import {
  CHAMBER_NAMES,
  PARTITION_CLEARANCE,
  PARTITION_STATION_CLEARANCE,
  PARTITION_THICKNESS,
  STATION_RADIUS,
  ccwAngleDelta,
  distanceToPartition,
  doorwayBearing,
  entranceOf,
  floorPlanFor,
  isInChamberArc,
  massingFor,
  onRing,
  resolveWalk,
  roomAt,
} from "../src/witchcraft/massing";
import type { Walk } from "../src/witchcraft/massing";

/* WORLD SLICE 7 -- INTERIOR FLOOR PLANS.

   Slices 3-6 built each district's terrace risers, solid enclosing wall with doorway, walkable
   terrace ground, and annular gallery roof with central sky oculus, but left the interior gallery
   undivided ("no floor plans" in TODO 5 bullet 1). Slice 7 organises each district around its
   central open sky court (`rotunda`, `r < oculusRadius`) and divides the annular gallery
   (`oculusRadius <= r <= wallRadius`) with four solid radial stone partition walls into four named
   chambers (`vestibule`, `east-wing`, `sanctum`, `west-wing`).

   These pure tests verify `floorPlanFor`, `roomAt`, `distanceToPartition`, and the radial partition
   collision inside `resolveWalk` that `world.tsx` renders and publishes on `canvas.dataset.room`. */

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

test("every district has a 4-chamber floor plan around its central rotunda, with doorway in vestibule and far axis in sanctum", () => {
  assert.equal(floorPlanFor("nosuchdistrict"), null);
  const door = doorwayBearing();
  const far = door + Math.PI;

  for (const d of DISTRICTS) {
    const m = massingFor(d.id)!;
    const plan = floorPlanFor(d.id);
    assert.ok(plan, `missing floorPlanFor(${d.id})`);
    assert.equal(plan.id, d.id);
    assert.equal(plan.rotundaRadius, m.oculusRadius);
    assert.equal(plan.wallRadius, m.wallRadius);
    assert.equal(plan.wallHeight, m.wallHeight);
    assert.equal(plan.partitions.length, 4);
    assert.deepEqual(
      plan.chambers.map((c) => c.name),
      [...CHAMBER_NAMES],
    );

    for (const pw of plan.partitions) {
      assert.equal(pw.innerRadius, m.oculusRadius);
      assert.equal(pw.outerRadius, m.wallRadius);
      assert.equal(pw.height, m.wallHeight);
      assert.equal(pw.thickness, PARTITION_THICKNESS);
    }

    // The four chamber spans partition the full 2*PI gallery circle without gaps or overlap.
    const totalArc = plan.chambers.reduce(
      (sum, c) => sum + ccwAngleDelta(c.startBearing, c.endBearing),
      0,
    );
    assert.ok(
      Math.abs(totalArc - Math.PI * 2) < 1e-9,
      `${d.id}: chamber arcs sum to ${totalArc}, expected 2*PI`,
    );

    // The entire entrance doorway gap lies strictly inside the vestibule chamber.
    const { halfWidth } = entranceOf(d);
    const vestibule = plan.chambers[0]!;
    assert.equal(vestibule.name, "vestibule");
    assert.ok(
      isInChamberArc(door - halfWidth, vestibule.startBearing, vestibule.endBearing),
      `${d.id}: doorway right edge not inside vestibule`,
    );
    assert.ok(
      isInChamberArc(door + halfWidth, vestibule.startBearing, vestibule.endBearing),
      `${d.id}: doorway left edge not inside vestibule`,
    );

    // The opposite diameter axis (`door + PI`) lies inside the sanctum chamber.
    const sanctum = plan.chambers[2]!;
    assert.equal(sanctum.name, "sanctum");
    assert.ok(
      isInChamberArc(far, sanctum.startBearing, sanctum.endBearing),
      `${d.id}: far axis not inside sanctum`,
    );
  }
});

test("every model station stands inside a named gallery chamber with clearance from every radial partition wall", () => {
  for (const s of STATIONS) {
    const d = DISTRICTS[s.district]!;
    const plan = floorPlanFor(d.id)!;
    const pos = { x: s.x, z: s.z };
    const room = roomAt(pos);
    assert.ok(
      room !== null && room.startsWith(`${d.id}:`) && room !== `${d.id}:rotunda`,
      `station ${s.model.id} in ${d.id} has unexpected room ${room}`,
    );

    const centre = { x: d.x, z: d.z };
    for (const pw of plan.partitions) {
      const clear = distanceToPartition(pos, centre, pw.bearing, pw.innerRadius, pw.outerRadius);
      assert.ok(
        clear >= PARTITION_STATION_CLEARANCE,
        `station ${s.model.id} in ${d.id} is only ${clear.toFixed(3)} u from partition at ${pw.bearing}`,
      );
    }
  }
});

test("walking through the doorway across any district traverses plaza -> vestibule -> rotunda -> sanctum", () => {
  assert.equal(roomAt({ x: 0, z: -48 }), null, "crossroads is open plaza");
  for (const d of DISTRICTS) {
    const m = massingFor(d.id)!;
    const centre = { x: d.x, z: d.z };
    const start = onRing(centre, m.wallRadius + 5, doorwayBearing());
    const far = onRing(centre, m.wallRadius + 20, doorwayBearing() + Math.PI);
    const path = walk(start, far, 400);

    const rooms: string[] = [];
    for (const p of path) {
      const label = roomAt(p) ?? "plaza";
      if (rooms.length === 0 || rooms[rooms.length - 1] !== label) {
        rooms.push(label);
      }
    }
    assert.deepEqual(
      rooms,
      ["plaza", `${d.id}:vestibule`, `${d.id}:rotunda`, `${d.id}:sanctum`],
      `${d.id}: expected plaza -> vestibule -> rotunda -> sanctum, got ${JSON.stringify(rooms)}`,
    );
  }
});

test("radial partition walls are solid: walking tangentially inside the gallery stops at the partition wall", () => {
  for (const d of DISTRICTS) {
    const plan = floorPlanFor(d.id)!;
    const centre = { x: d.x, z: d.z };
    const r = STATION_RADIUS; // r = 13, inside the roofed gallery [oculusRadius, wallRadius]

    // Start inside the vestibule at doorwayBearing() and try to walk straight to a point in
    // east-wing on the other side of partition[0] without entering the central rotunda.
    const part0 = plan.partitions[0]!;
    const from = onRing(centre, r, part0.bearing - 0.32);
    const target = onRing(centre, r, part0.bearing + 0.32);
    assert.equal(roomAt(from), `${d.id}:vestibule`);
    assert.equal(roomAt(target), `${d.id}:east-wing`);

    const path = walk(from, target, 120);
    const end = path[path.length - 1]!;
    assert.equal(
      roomAt(end),
      `${d.id}:vestibule`,
      `${d.id}: walked straight through radial partition[0] into ${roomAt(end)}`,
    );
    const clear = distanceToPartition(end, centre, part0.bearing, part0.innerRadius, part0.outerRadius);
    assert.ok(
      clear >= PARTITION_CLEARANCE - 0.1,
      `${d.id}: stopped too close (${clear.toFixed(3)}) to partition[0]`,
    );
  }
});

test("chambers communicate via the central rotunda: walking vestibule -> rotunda -> east-wing and west-wing succeeds", () => {
  for (const d of DISTRICTS) {
    const plan = floorPlanFor(d.id)!;
    const centre = { x: d.x, z: d.z };
    const rGallery = STATION_RADIUS;
    const rRotunda = plan.rotundaRadius - 2.0;

    const startVestibule = onRing(centre, rGallery, doorwayBearing());
    assert.equal(roomAt(startVestibule), `${d.id}:vestibule`);

    // Step into the central rotunda
    const leg1 = walk(startVestibule, centre, 80);
    const inRotunda = leg1[leg1.length - 1]!;
    assert.equal(roomAt(inRotunda), `${d.id}:rotunda`);

    // From the rotunda, walk out into the east-wing midpoint
    const eastChamber = plan.chambers[1]!;
    const eastMid =
      eastChamber.startBearing + ccwAngleDelta(eastChamber.startBearing, eastChamber.endBearing) / 2;
    const eastTarget = onRing(centre, rGallery, eastMid);
    const leg2 = walk(inRotunda, eastTarget, 80);
    const inEast = leg2[leg2.length - 1]!;
    assert.equal(roomAt(inEast), `${d.id}:east-wing`, `${d.id}: could not enter east-wing from rotunda`);

    // Return to rotunda and walk out into the west-wing midpoint
    const backToRotunda = walk(inEast, onRing(centre, rRotunda, eastMid), 80);
    const inRotunda2 = backToRotunda[backToRotunda.length - 1]!;
    assert.equal(roomAt(inRotunda2), `${d.id}:rotunda`);

    const westChamber = plan.chambers[3]!;
    const westMid =
      westChamber.startBearing + ccwAngleDelta(westChamber.startBearing, westChamber.endBearing) / 2;
    const westTarget = onRing(centre, rGallery, westMid);
    const leg3 = walk(inRotunda2, westTarget, 80);
    const inWest = leg3[leg3.length - 1]!;
    assert.equal(roomAt(inWest), `${d.id}:west-wing`, `${d.id}: could not enter west-wing from rotunda`);
  }
});
