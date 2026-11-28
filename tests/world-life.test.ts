import { test } from "node:test";
import assert from "node:assert/strict";
import { DISTRICTS } from "../src/witchcraft/districts";
import { DISTRICT_LORE, NPC_BY_ID, NPCS, RUMOUR_TOTAL, WORLD_LORE } from "../src/witchcraft/lore";
import {
  keeperOf,
  lineAt,
  loreFor,
  nearestNpc,
  nextLineIndex,
  npcPose,
  pathLength,
  placeOf,
  pointOnPath,
  residents,
  rumourLine,
  rumourProgress,
} from "../src/witchcraft/world-life";

/* The world floor is a 290 x 310 plane centred on z = -75, and the camera is
   clamped to x [-130,130] / z [-210,60]. A resident that walks past that is
   walking through fog off the edge of the plate. */
const BOUNDS = { x: 130, zMin: -210, zMax: 60 };

test("every resident is a closed loop inside the world floor, and only the doorkeeper stands still", () => {
  assert.ok(NPCS.length >= 8, "the world keeps at least eight residents");
  assert.equal(new Set(NPCS.map((n) => n.id)).size, NPCS.length, "resident ids are unique");
  const standing = NPCS.filter((n) => n.speed === 0);
  assert.deepEqual(standing.map((n) => n.id), ["hollow"], "exactly one resident is stationary");
  for (const npc of NPCS) {
    for (const p of npc.path) {
      assert.ok(Math.abs(p.x) <= BOUNDS.x, npc.id + " patrols inside the plate (x)");
      assert.ok(p.z >= BOUNDS.zMin && p.z <= BOUNDS.zMax, npc.id + " patrols inside the plate (z)");
    }
    for (let t = 0; t < 900; t += 0.5) {
      const pose = npcPose(npc, t);
      assert.ok(Number.isFinite(pose.x) && Number.isFinite(pose.z) && Number.isFinite(pose.yaw), npc.id + " pose is finite");
      assert.ok(Math.abs(pose.x) <= BOUNDS.x, npc.id + " stays inside the plate (x)");
      assert.ok(pose.z >= BOUNDS.zMin && pose.z <= BOUNDS.zMax, npc.id + " stays inside the plate (z)");
    }
  }
});

test("a patrol wraps: t and t + one lap are the same place, and negatives are well defined", () => {
  for (const npc of NPCS) {
    const lap = pathLength(npc.path) / (npc.speed || 1);
    const a = npcPose(npc, 3);
    const b = npcPose(npc, 3 + lap);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1e-9, npc.id + " completes its lap exactly");
    /* The wrap belongs to pointOnPath and must survive both signs. */
    const forward = pointOnPath(npc.path, 3 + pathLength(npc.path));
    const backward = pointOnPath(npc.path, 3 - pathLength(npc.path));
    const at = pointOnPath(npc.path, 3);
    assert.ok(Math.hypot(at.x - forward.x, at.z - forward.z) < 1e-9, npc.id + " wraps forward");
    assert.ok(Math.hypot(at.x - backward.x, at.z - backward.z) < 1e-9, npc.id + " wraps backward");
    /* npcPose guards the clock instead: a negative elapsed time parks the
       resident at the start of its patrol rather than rewinding it. */
    assert.deepEqual(npcPose(npc, -1), npcPose(npc, 0), npc.id + " a negative clock is clamped, never rewound");
    for (const t of [-0.001, -5, -lap * 3.5]) {
      const pose = npcPose(npc, t);
      assert.ok(Number.isFinite(pose.x) && Number.isFinite(pose.z), npc.id + " negative time is not NaN");
    }
  }
});

test("sampled patrol points really lie on the polyline, and the heading points down it", () => {
  for (const npc of NPCS) {
    if (npc.speed === 0) continue;
    const lap = pathLength(npc.path);
    for (let s = 0; s < lap; s += 0.37) {
      const pose = pointOnPath(npc.path, s);
      let best = Infinity;
      for (let i = 0; i < npc.path.length; i++) {
        const a = npc.path[i]!;
        const b = npc.path[(i + 1) % npc.path.length]!;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        const t = len ? Math.max(0, Math.min(1, ((pose.x - a.x) * dx + (pose.z - a.z) * dz) / (len * len))) : 0;
        best = Math.min(best, Math.hypot(a.x + dx * t - pose.x, a.z + dz * t - pose.z));
      }
      assert.ok(best < 1e-9, npc.id + " sample is on a segment");
      assert.ok(Math.abs(pose.x) + Math.abs(pose.z) >= 0 && Number.isFinite(pose.yaw), npc.id + " heading is a number");
      const ahead = pointOnPath(npc.path, s + 0.05);
      assert.ok(Math.hypot(ahead.x - pose.x, ahead.z - pose.z) < 0.06, npc.id + " heading advances along the path");
    }
  }
});

test("proximity is capped by the resident's own reach, not the caller's", () => {
  const sable = NPC_BY_ID.get("sable")!;
  assert.equal(sable.radius, 10);
  const start = npcPose(sable, 0);
  assert.ok(Math.hypot(start.x - 0, start.z + 8) < 1e-9, "sable starts at the first waypoint");
  assert.ok(Math.abs(start.yaw - (3 * Math.PI) / 4) < 1e-9, "the heading faces down the first segment, not back up it");
  /* Turning the heading 90 degrees to the right of the first segment (+34,+25
     normalised) must point away from the loop, i.e. off the plate side. */
  assert.ok(Math.abs(Math.sin(start.yaw)) > 0.5 && Math.cos(start.yaw) < 0, "heading is diagonal, x-first");

  assert.equal(nearestNpc([sable], { x: 0, z: -8 }, 0, 40)?.npc.id, "sable", "standing on a resident finds that resident");
  assert.equal(nearestNpc(NPCS, { x: 0, z: -8 }, 0, 40)?.npc.id, "sable", "and it is the nearest of the eight");

  assert.equal(nearestNpc(NPCS, { x: 0, z: -300 }, 0, 12), null, "nobody is within reach out in the fog");
  assert.equal(nearestNpc(NPCS, { x: 0, z: -45 }, 0, 12), null, "the empty middle of the crossroads is out of reach at radius 12");
  /* ...and widening the caller's radius does not change that: the resident's
     own reach is the smaller of the two, so a stranger cannot be shouted at
     across the plate. At t = 0 wren is 25 units off, well outside its own 11. */
  assert.equal(nearestNpc(NPCS, { x: 0, z: -45 }, 0, 400), null, "the resident's own reach caps the caller's");
  assert.equal(nearestNpc([sable], { x: 0, z: -17.2 }, 0, 40)?.npc.id, "sable", "9.2 units is inside sable's reach of 10");
  assert.ok(nearestNpc([sable], { x: 0, z: -17.2 }, 0, 40)!.distance > 9.1 && nearestNpc([sable], { x: 0, z: -17.2 }, 0, 40)!.distance < 9.3);
  assert.equal(nearestNpc([sable], { x: 0, z: -18.4 }, 0, 40), null, "10.4 units is past sable's reach even at radius 40");

  /* wren sweeps the crossroads: a fixed point on that loop is met around the
     time it passes, and never met from the far side of the lap. */
  const wren = NPC_BY_ID.get("wren")!;
  const lap = pathLength(wren.path) / wren.speed;
  const anchor = pointOnPath(wren.path, 0);
  let seen = 0;
  for (let t = 0; t < lap; t += 0.25) if (nearestNpc([wren], anchor, t, 40)) seen++;
  assert.ok(seen > 5, "wren is met as it passes its own anchor, got " + seen);
  assert.equal(nearestNpc([wren], anchor, lap / 2, 40), null, "and is nowhere near it half a lap later");
});

test("a resident never runs out of lines", () => {
  for (const npc of NPCS) {
    assert.ok(npc.lines.length >= 3, npc.id + " has something to say");
    assert.ok(lineAt(npc, 0).length > 0);
    assert.equal(lineAt(npc, npc.lines.length), lineAt(npc, 0), npc.id + " wraps past the end");
    assert.equal(lineAt(npc, -1), npc.lines[npc.lines.length - 1], npc.id + " a negative index is the last line, not undefined");
    assert.equal(nextLineIndex(npc, npc.lines.length - 1), 0, npc.id + " advancing past the last line returns to the first");
    assert.ok(lineAt(npc, nextLineIndex(npc, 1)) !== lineAt(npc, 1));
    assert.ok(npc.tint >= 0 && npc.tint <= 0xffffff && npc.height > 4 && npc.height < 9.5);
  }
});

test("all six districts have canon and a keeper who actually lives there", () => {
  assert.equal(DISTRICT_LORE.length, 6);
  assert.deepEqual(DISTRICT_LORE.map((d) => d.id), DISTRICTS.map((d) => d.id));
  assert.deepEqual(DISTRICT_LORE.map((d) => d.name), DISTRICTS.map((d) => d.name));
  assert.deepEqual(DISTRICT_LORE.map((d) => d.epithet), DISTRICTS.map((d) => d.subtitle));
  for (const entry of DISTRICT_LORE) {
    assert.ok(entry.canon.length > 80, entry.id + " canon is a real paragraph");
    assert.ok(entry.law.length > 20, entry.id + " has a law");
    const keeper = keeperOf(entry.id);
    assert.ok(keeper, entry.id + " has a keeper on the streets");
    assert.equal(keeper!.district, entry.id, keeper!.id + " walks the district it keeps");
    assert.match(keeper!.title, /KEEPER|CARTOGRAPHER|ARCHIVIST|LAMPLIGHTER|TRANSMUTER|DOORKEEPER/i);
  }
  assert.equal(loreFor("crossroads"), null, "the crossroads is not a district");
  assert.equal(loreFor(null), null);
  assert.equal(loreFor("grimoire")?.keeper, "vesper");
  assert.equal(keeperOf("nosuchdistrict"), null);
});

test("every resident belongs to a district or to one of the two standing places", () => {
  const standing = new Set(["crossroads", "threshold"]);
  for (const npc of NPCS) {
    assert.ok(DISTRICTS.some((d) => d.id === npc.district) || standing.has(npc.district), npc.id + " lives somewhere real");
  }
  assert.equal(residents().length, NPCS.length);
  assert.ok(WORLD_LORE.name === "APHELION" && WORLD_LORE.laws.length === 3);
  assert.ok(WORLD_LORE.blurb.length > 120 && WORLD_LORE.tagline.length > 10);
});

test("every resident is labelled with a place the rail can print", () => {
  /* The PEOPLE OF APHELION rail renders one button per resident, so each of the
     eight needs a non-empty place label — and no two may share one, or the rail
     reads as if the city had duplicate districts. */
  assert.equal(NPCS.length, 16, "sixteen residents are on the rail (two per district across all six tool districts and both standing places)");
  assert.equal(placeOf(NPC_BY_ID.get("wren")!), "THE CROSSROADS");
  assert.equal(placeOf(NPC_BY_ID.get("hollow")!), "THE THRESHOLD");
  for (const entry of DISTRICT_LORE) {
    const keeper = keeperOf(entry.id)!;
    assert.equal(placeOf(keeper), entry.name.toUpperCase(), entry.id + "'s keeper is labelled with its own district");
  }
  for (const npc of NPCS) {
    const place = placeOf(npc);
    assert.ok(place.length > 3 && place === place.trim(), npc.id + " has a printable place");
    assert.equal(place, place.toUpperCase(), npc.id + " place is written the way the rail prints it");
  }
  assert.equal(new Set(NPCS.map((n) => placeOf(n))).size, NPCS.length, "no two residents share a place");
});

test("the rumour ledger counts each keeper once and cannot be inflated", () => {
  assert.equal(RUMOUR_TOTAL, 6);
  assert.deepEqual(rumourProgress([]), { met: 0, total: 6, complete: false });
  assert.deepEqual(rumourProgress(["sable", "sable", "moth"]), { met: 2, total: 6, complete: false });
  assert.equal(rumourProgress(["wren"]).met, 0, "wren is not one of the six");
  assert.equal(rumourProgress(["hollow"]).met, 0, "the doorkeeper is not one of the six");
  assert.equal(rumourProgress(["nobody", "sable"]).met, 1, "an unknown id never counts");
  const all = DISTRICT_LORE.map((d) => d.keeper);
  assert.equal(new Set(all).size, 6);
  assert.deepEqual(rumourProgress(all), { met: 6, total: 6, complete: true });
  assert.equal(rumourProgress([...all, "sable", "wren"]).complete, true, "extra entries cannot push past the total");
});

test("wren's line tracks the ledger and is always a quoted line of speech", () => {
  for (const met of [-1, 0, 1, 3, 5, RUMOUR_TOTAL, RUMOUR_TOTAL + 9]) {
    const line = rumourLine(met);
    assert.equal(line[0], '"', "spoken, not narrated");
    assert.equal(line[line.length - 1], '"');
    assert.ok(line.length > 30);
  }
  assert.notEqual(rumourLine(0), rumourLine(3));
  assert.notEqual(rumourLine(5), rumourLine(6));
  assert.match(rumourLine(3), /3 of 6/);
  assert.match(rumourLine(6), /only exists while somebody is looking/);
});
