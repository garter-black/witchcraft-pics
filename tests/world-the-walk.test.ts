import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ALL_DISTRICTS,
  DISTRICTS,
  STANDING_DISTRICTS,
} from "../src/witchcraft/districts";
import {
  NPC_BY_ID,
  WAYSTONES,
  WAYSTONE_BY_ID,
} from "../src/witchcraft/lore";
import {
  WAYSTONE_MASSING,
  basinAt,
  isStandingWall,
  resolveWalk,
  topographyAt,
  waystoneMassingFor,
  worldSurfaceAt,
} from "../src/witchcraft/massing";
import {
  WAYSTONE_REACH,
  compassBearingLabel,
  nearestWaystone,
  nextUnattunedWaystone,
  walkProgress,
  waystoneFor,
  waystoneLine,
} from "../src/witchcraft/world-life";

test("Slice 12 — eight field waystones (WST-01..WST-08) span all eight districts across Aphelion and sit on walkable ground outside walls and basins", () => {
  assert.equal(WAYSTONES.length, 8, "eight field waystones anchor the walking corridors of Aphelion");
  assert.equal(WAYSTONE_BY_ID.size, 8);
  assert.equal(WAYSTONE_MASSING.length, 8);

  const districtIds = new Set(ALL_DISTRICTS.map((d) => d.id));
  const coveredDistricts = new Set<string>();
  const codes = new Set<string>();

  for (const w of WAYSTONES) {
    assert.match(w.code, /^WST-0[1-8]$/, `valid waystone code ${w.code}`);
    assert.ok(!codes.has(w.code), `unique waystone code ${w.code}`);
    codes.add(w.code);
    assert.ok(districtIds.has(w.district), `${w.id} belongs to a valid district ${w.district}`);
    coveredDistricts.add(w.district);
    assert.ok(NPC_BY_ID.has(w.keeper), `${w.id} names a valid keeper ${w.keeper}`);
    assert.ok(w.title.length >= 10, `${w.id} has an authored title`);
    assert.ok(w.corridor.includes("·"), `${w.id} names its corridor and landmark`);
    assert.ok(w.inscription.length >= 60, `${w.id} carries a carved field inscription`);
    assert.ok(w.fieldNote.length >= 30, `${w.id} carries a keeper field note`);
    assert.ok(w.promptTrace.length >= 50, `${w.id} carries a workbench prompt trace`);
    assert.ok(w.modelId.length > 0, `${w.id} names a target studio model`);

    const p = { x: w.x, z: w.z };
    assert.equal(isStandingWall(p), false, `${w.id} is not embedded inside a standing wall`);
    assert.equal(basinAt(p), null, `${w.id} is not sunk inside an obsidian basin`);

    // A walker stepping up to the waystone from 3 units south can reach its exact coordinate unobstructed.
    const stepped = resolveWalk({ x: w.x, z: w.z + 3 }, p);
    assert.ok(
      Math.hypot(stepped.x - p.x, stepped.z - p.z) < 1e-6,
      `${w.id} at (${w.x}, ${w.z}) is directly reachable on foot via resolveWalk`,
    );

    const wm = waystoneMassingFor(w.id);
    assert.ok(wm, `waystoneMassingFor(${w.id}) exists`);
    assert.equal(wm!.code, w.code);
    assert.equal(wm!.surfaceElevation, worldSurfaceAt(p));
    assert.ok(wm!.obeliskHeight >= 4.0 && wm!.plinthRadius > 1.0);
  }

  assert.equal(
    coveredDistricts.size,
    DISTRICTS.length + STANDING_DISTRICTS.length,
    "all 6 tool districts and 2 standing-place districts have a dedicated field waystone",
  );

  // Causeway waystones for the elevated districts (Nocturne, Eidolon, Phantasm, Aevum, Grimoire) sit on sloped causeway ramps (topographyAt > 0).
  for (const id of ["nocturne-ramp", "eidolon-step", "phantasm-overlook", "aevum-overlook", "grimoire-ascent"]) {
    const w = waystoneFor(id)!;
    assert.ok(
      topographyAt({ x: w.x, z: w.z }) > 0,
      `${id} sits on its district's sloped approach causeway above city datum`,
    );
  }
});

test("Slice 12 — walking forward (W) from the initial camera spawn (12, 10.2) brings WST-01 into attunement reach and advances walk telemetry", () => {
  // Initial spawn in world.tsx is (12, 10.2) facing (12, -3), i.e., walking due North (0, -1).
  let pos = { x: 12, z: 10.2 };
  let distanceWalked = 0;

  // Before walking, distance to WST-01 (14, -2) is hypot(2, -12.2) = 12.36 > WAYSTONE_REACH (11).
  assert.equal(nearestWaystone(WAYSTONES, pos, WAYSTONE_REACH), null);

  const firstCompass = nextUnattunedWaystone([], pos);
  assert.ok(firstCompass);
  assert.equal(firstCompass!.waystone.id, "threshold-lantern");
  assert.equal(firstCompass!.bearingLabel, "N");

  // Take 4 keyboard steps of 3.0 units North along -z through resolveWalk.
  for (let i = 0; i < 4; i++) {
    const next = resolveWalk(pos, { x: pos.x, z: pos.z - 3.0 });
    distanceWalked += Math.hypot(next.x - pos.x, next.z - pos.z);
    pos = next;
  }

  assert.ok(Math.abs(distanceWalked - 12.0) < 1e-6, "walker accumulated 12m on foot");
  const near = nearestWaystone(WAYSTONES, pos, WAYSTONE_REACH);
  assert.ok(near, "walker is now within WAYSTONE_REACH of WST-01");
  assert.equal(near!.waystone.id, "threshold-lantern");
  assert.equal(near!.waystone.code, "WST-01");
  assert.ok(near!.distance < 3.0);

  // Lookup by id and by code both resolve WST-01; unknown returns null.
  assert.equal(waystoneFor("threshold-lantern")?.code, "WST-01");
  assert.equal(waystoneFor("wst-08")?.id, "grimoire-ascent");
  assert.equal(waystoneFor("nosuchstone"), null);
  assert.equal(waystoneFor(null), null);
});

test("Slice 12 — walkProgress, nextUnattunedWaystone, compassBearingLabel,waystoneLine and world.tsx/witchcraft.css wiring are complete", () => {
  assert.equal(compassBearingLabel({ x: 0, z: 0 }, { x: 0, z: -10 }), "N");
  assert.equal(compassBearingLabel({ x: 0, z: 0 }, { x: 10, z: -10 }), "NE");
  assert.equal(compassBearingLabel({ x: 0, z: 0 }, { x: 10, z: 0 }), "E");
  assert.equal(compassBearingLabel({ x: 0, z: 0 }, { x: 0, z: 10 }), "S");
  assert.equal(compassBearingLabel({ x: 0, z: 0 }, { x: -10, z: 0 }), "W");
  assert.equal(compassBearingLabel({ x: 5, z: -5 }, { x: 5, z: -5 }), "HERE");

  const p0 = walkProgress([], 0);
  assert.equal(p0.attuned, 0);
  assert.equal(p0.total, 8);
  assert.equal(p0.complete, false);
  assert.equal(p0.missing.length, 8);
  assert.match(waystoneLine(0, 0), /Eight field waystones/);

  const p3 = walkProgress(["threshold-lantern", "anima-causeway", "crossroads-meridian", "threshold-lantern"], 42.6);
  assert.equal(p3.attuned, 3, "deduplicates attuned waystone ids");
  assert.equal(p3.distanceMetres, 43);
  assert.equal(p3.complete, false);
  assert.match(waystoneLine(p3.attuned, p3.distanceMetres), /3 of 8/);

  const pAll = walkProgress(
    WAYSTONES.map((w) => w.id),
    310,
  );
  assert.equal(pAll.attuned, 8);
  assert.equal(pAll.complete, true);
  assert.equal(pAll.missing.length, 0);
  assert.equal(nextUnattunedWaystone(WAYSTONES.map((w) => w.id), { x: 0, z: 0 }), null);
  assert.match(waystoneLine(8, 310), /All 8 field waystones/);

  const worldSrc = fs.readFileSync(path.resolve("src/witchcraft/world.tsx"), "utf8");
  assert.ok(worldSrc.includes('className="world-walk-hud"'), "world-walk-hud wired in world.tsx");
  assert.ok(worldSrc.includes('className="world-waystone-modal"'), "world-waystone-modal wired in world.tsx");
  assert.ok(worldSrc.includes('className="world-waystone-near"'), "world-waystone-near banner wired in world.tsx");
  assert.ok(worldSrc.includes("CAST FIELD TRACE IN WORKBENCH ↗"), "waystone trace workbench adoption button wired");
  assert.ok(worldSrc.includes("renderer.domElement.dataset.waystones"), "canvas dataset.waystones wired");
  assert.ok(worldSrc.includes("renderer.domElement.dataset.walkDist"), "canvas dataset.walkDist wired");
  assert.ok(worldSrc.includes("for(const wm of WAYSTONE_MASSING)"), "3D WAYSTONE_MASSING geometry loop wired");

  const cssSrc = fs.readFileSync(path.resolve("src/witchcraft/witchcraft.css"), "utf8");
  assert.ok(cssSrc.includes(".world-walk-hud"), "witchcraft.css styles .world-walk-hud");
  assert.ok(cssSrc.includes(".world-waystone-modal"), "witchcraft.css styles .world-waystone-modal");
});
